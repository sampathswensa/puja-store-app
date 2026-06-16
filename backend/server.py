from fastapi import FastAPI, APIRouter, HTTPException, Depends, status, Header, UploadFile, File, Form
from fastapi.responses import StreamingResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import io
import logging
from pathlib import Path
from pydantic import BaseModel, Field, EmailStr
from typing import List, Optional
import uuid
from datetime import datetime, timezone, timedelta, date
import bcrypt
import jwt as pyjwt
import httpx

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

mongo_url = os.environ["MONGO_URL"]
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ["DB_NAME"]]

JWT_SECRET = os.environ.get("JWT_SECRET", "divine-puja-secret-key-change-me-prod")
JWT_ALG = "HS256"
JWT_EXPIRES_DAYS = 30

app = FastAPI(title="Divine Puja Store API")
api = APIRouter(prefix="/api")


# ---------- Models ----------
class UserSignup(BaseModel):
    name: str
    email: EmailStr
    password: str
    phone: Optional[str] = None


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class UserOut(BaseModel):
    id: str
    name: str
    email: str
    phone: Optional[str] = None
    is_admin: bool = False
    loyalty_points: int = 0
    referral_code: Optional[str] = None
    created_at: str


class AuthResponse(BaseModel):
    token: str
    user: UserOut


class Category(BaseModel):
    id: str
    name: str
    slug: str
    icon: str  # emoji or symbol
    image: str


class Product(BaseModel):
    id: str
    name: str
    slug: str
    category_id: str
    category_name: str
    price: float
    mrp: float
    discount_percent: int
    description: str
    images: List[str]
    rating: float
    review_count: int
    stock: int
    is_featured: bool = False
    is_trending: bool = False
    is_best_seller: bool = False
    is_bundle: bool = False
    festival: Optional[str] = None  # "diwali" | "navratri" | "holi" | None
    bundle_items: List[str] = []  # product names included
    tags: List[str] = []
    # Pre-order fields
    is_preorder: bool = False
    preorder_discount_percent: int = 0  # extra discount when pre-ordering
    available_from: Optional[str] = None  # ISO date when ships


class ProductIn(BaseModel):
    name: str
    category_id: str
    price: float
    mrp: float
    description: str
    images: List[str] = []
    stock: int = 0
    is_featured: bool = False
    is_trending: bool = False
    is_best_seller: bool = False
    is_bundle: bool = False
    festival: Optional[str] = None
    bundle_items: List[str] = []
    tags: List[str] = []


class Review(BaseModel):
    id: str
    product_id: str
    user_id: str
    user_name: str
    rating: int
    comment: str
    created_at: str


class ReviewIn(BaseModel):
    rating: int = Field(ge=1, le=5)
    comment: str


class OrderStatusUpdate(BaseModel):
    status: str  # placed | confirmed | shipped | out_for_delivery | delivered | cancelled


class GoogleSessionIn(BaseModel):
    session_token: str


class CartItem(BaseModel):
    product_id: str
    quantity: int


class AddToCart(BaseModel):
    product_id: str
    quantity: int = 1


class UpdateCart(BaseModel):
    quantity: int


class Address(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    full_name: str
    phone: str
    line1: str
    line2: Optional[str] = ""
    city: str
    state: str
    pincode: str
    is_default: bool = False


class AddressIn(BaseModel):
    full_name: str
    phone: str
    line1: str
    line2: Optional[str] = ""
    city: str
    state: str
    pincode: str
    is_default: bool = False


class CheckoutRequest(BaseModel):
    address_id: str
    payment_method: str  # "cod" | "upi" | "card"
    coupon_code: Optional[str] = None


class OrderItem(BaseModel):
    product_id: str
    name: str
    image: str
    price: float
    quantity: int


class Order(BaseModel):
    id: str
    user_id: str
    items: List[OrderItem]
    subtotal: float
    shipping: float
    discount: float
    total: float
    address: dict
    payment_method: str
    payment_status: str  # "pending" | "paid"
    status: str  # "placed" | "confirmed" | "shipped" | "out_for_delivery" | "delivered" | "cancelled"
    coupon_code: Optional[str] = None
    created_at: str


class Quote(BaseModel):
    id: str
    text: str
    author: str


class Deity(BaseModel):
    id: str
    name: str
    image: str
    mantra: str


class Video(BaseModel):
    id: str
    title: str
    thumbnail: str
    url: str
    category: str


# ---------- Auth Helpers ----------
def hash_password(p: str) -> str:
    return bcrypt.hashpw(p.encode(), bcrypt.gensalt()).decode()


def verify_password(p: str, h: str) -> bool:
    try:
        return bcrypt.checkpw(p.encode(), h.encode())
    except Exception:
        return False


def make_token(user_id: str) -> str:
    payload = {
        "sub": user_id,
        "exp": datetime.now(timezone.utc) + timedelta(days=JWT_EXPIRES_DAYS),
        "iat": datetime.now(timezone.utc),
    }
    return pyjwt.encode(payload, JWT_SECRET, algorithm=JWT_ALG)


async def get_current_user(authorization: Optional[str] = Header(None)) -> dict:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing token")
    token = authorization.split(" ", 1)[1]
    try:
        payload = pyjwt.decode(token, JWT_SECRET, algorithms=[JWT_ALG])
    except Exception:
        raise HTTPException(status_code=401, detail="Invalid token")
    user = await db.users.find_one({"id": payload["sub"]}, {"_id": 0, "password": 0})
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    return user


async def get_current_admin(user=Depends(get_current_user)) -> dict:
    if not user.get("is_admin"):
        raise HTTPException(status_code=403, detail="Admin access required")
    return user


def user_out(u: dict) -> "UserOut":
    return UserOut(
        id=u["id"],
        name=u["name"],
        email=u["email"],
        phone=u.get("phone"),
        is_admin=u.get("is_admin", False),
        loyalty_points=u.get("loyalty_points", 0),
        referral_code=u.get("referral_code"),
        created_at=u["created_at"],
    )


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


# ---------- Auth Routes ----------
@api.post("/auth/signup", response_model=AuthResponse)
async def signup(body: UserSignup):
    existing = await db.users.find_one({"email": body.email.lower()})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    user_id = str(uuid.uuid4())
    doc = {
        "id": user_id,
        "name": body.name,
        "email": body.email.lower(),
        "phone": body.phone,
        "password": hash_password(body.password),
        "is_admin": False,
        "loyalty_points": 0,
        "referral_code": "REF" + uuid.uuid4().hex[:6].upper(),
        "created_at": now_iso(),
    }
    await db.users.insert_one(doc)
    token = make_token(user_id)
    return AuthResponse(token=token, user=user_out(doc))


@api.post("/auth/login", response_model=AuthResponse)
async def login(body: UserLogin):
    user = await db.users.find_one({"email": body.email.lower()})
    if not user or not verify_password(body.password, user["password"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    token = make_token(user["id"])
    return AuthResponse(token=token, user=user_out(user))


@api.get("/auth/me", response_model=UserOut)
async def me(user=Depends(get_current_user)):
    return user_out(user)


@api.post("/auth/google", response_model=AuthResponse)
async def google_session(body: GoogleSessionIn):
    """Exchange Emergent Google session_token for our app JWT.
    Frontend gets session_id from OAuth redirect, calls Emergent session-data
    endpoint to get session_token + profile, then posts that here.
    """
    async with httpx.AsyncClient(timeout=10) as cx:
        r = await cx.get(
            "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data",
            headers={"X-Session-ID": body.session_token},
        )
    if r.status_code != 200:
        raise HTTPException(status_code=401, detail="Invalid Google session")
    data = r.json()
    email = (data.get("email") or "").lower()
    name = data.get("name") or "Devotee"
    if not email:
        raise HTTPException(status_code=400, detail="Email not present in session")
    existing = await db.users.find_one({"email": email})
    if existing:
        user_id = existing["id"]
        user = existing
    else:
        user_id = str(uuid.uuid4())
        user = {
            "id": user_id,
            "name": name,
            "email": email,
            "phone": None,
            "password": "",  # no password for OAuth user
            "is_admin": False,
            "loyalty_points": 0,
            "referral_code": "REF" + uuid.uuid4().hex[:6].upper(),
            "created_at": now_iso(),
            "oauth_provider": "google",
        }
        await db.users.insert_one(user)
    token = make_token(user_id)
    return AuthResponse(token=token, user=user_out(user))


# ---------- Catalog Routes ----------
@api.get("/categories", response_model=List[Category])
async def list_categories():
    docs = await db.categories.find({}, {"_id": 0}).to_list(200)
    return docs


@api.get("/products", response_model=List[Product])
async def list_products(
    category: Optional[str] = None,
    q: Optional[str] = None,
    trending: Optional[bool] = None,
    best_seller: Optional[bool] = None,
    featured: Optional[bool] = None,
    festival: Optional[str] = None,
    bundle: Optional[bool] = None,
    preorder: Optional[bool] = None,
    sort: Optional[str] = None,
):
    query: dict = {}
    if category:
        query["category_id"] = category
    if trending is True:
        query["is_trending"] = True
    if best_seller is True:
        query["is_best_seller"] = True
    if featured is True:
        query["is_featured"] = True
    if festival:
        query["festival"] = festival
    if bundle is True:
        query["is_bundle"] = True
    if preorder is True:
        query["is_preorder"] = True
    if q:
        query["$or"] = [
            {"name": {"$regex": q, "$options": "i"}},
            {"description": {"$regex": q, "$options": "i"}},
            {"tags": {"$regex": q, "$options": "i"}},
        ]
    cursor = db.products.find(query, {"_id": 0})
    docs = await cursor.to_list(500)
    if sort == "price_asc":
        docs.sort(key=lambda x: x["price"])
    elif sort == "price_desc":
        docs.sort(key=lambda x: -x["price"])
    elif sort == "rating":
        docs.sort(key=lambda x: -x["rating"])
    return docs


@api.get("/products/{product_id}", response_model=Product)
async def get_product(product_id: str):
    doc = await db.products.find_one({"id": product_id}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Product not found")
    return doc


# ---------- Spiritual Content ----------
@api.get("/spiritual/quotes", response_model=List[Quote])
async def get_quotes():
    docs = await db.quotes.find({}, {"_id": 0}).to_list(100)
    return docs


@api.get("/spiritual/quote-of-day", response_model=Quote)
async def quote_of_day():
    today = date.today().isoformat()
    # cached AI-generated quote for today
    cached = await db.ai_quotes.find_one({"date": today}, {"_id": 0})
    if cached:
        return Quote(id=cached["id"], text=cached["text"], author=cached["author"])
    # try generating fresh quote with Claude
    api_key = os.environ.get("EMERGENT_LLM_KEY")
    if api_key:
        try:
            from emergentintegrations.llm.chat import LlmChat, UserMessage

            chat = LlmChat(
                api_key=api_key,
                session_id=f"divine-quote-{today}",
                system_message=(
                    "You are a Hindu spiritual sage. Generate ONE inspiring, "
                    "concise quote (max 18 words) drawing from Bhagavad Gita, "
                    "Upanishads, Ramayana, or devotional wisdom. "
                    "Respond ONLY in JSON: {\"text\": \"...\", \"author\": \"...\"}. "
                    "No markdown, no preamble."
                ),
            ).with_model("anthropic", "claude-sonnet-4-6")
            resp = await chat.send_message(
                UserMessage(text="Today's spiritual quote please.")
            )
            import json as _json, re as _re

            content = resp if isinstance(resp, str) else str(resp)
            m = _re.search(r"\{.*\}", content, _re.DOTALL)
            if m:
                data = _json.loads(m.group(0))
                q = {
                    "id": f"ai-{today}",
                    "date": today,
                    "text": data.get("text", "").strip(),
                    "author": data.get("author", "Sacred Wisdom").strip(),
                }
                if q["text"]:
                    await db.ai_quotes.insert_one(q)
                    return Quote(id=q["id"], text=q["text"], author=q["author"])
        except Exception as e:
            logger.warning(f"AI quote generation failed: {e}")
    # fallback to seeded quotes by day-of-month
    docs = await db.quotes.find({}, {"_id": 0}).to_list(100)
    if not docs:
        raise HTTPException(status_code=404, detail="No quotes")
    idx = datetime.now(timezone.utc).day % len(docs)
    return docs[idx]


@api.get("/spiritual/deities", response_model=List[Deity])
async def get_deities():
    return await db.deities.find({}, {"_id": 0}).to_list(50)


@api.get("/spiritual/videos", response_model=List[Video])
async def get_videos():
    return await db.videos.find({}, {"_id": 0}).to_list(100)


# ---------- Cart ----------
@api.get("/cart")
async def get_cart(user=Depends(get_current_user)):
    cart = await db.carts.find_one({"user_id": user["id"]}, {"_id": 0})
    if not cart:
        cart = {"user_id": user["id"], "items": []}
    items_out = []
    subtotal = 0.0
    for it in cart.get("items", []):
        p = await db.products.find_one({"id": it["product_id"]}, {"_id": 0})
        if not p:
            continue
        line_total = p["price"] * it["quantity"]
        subtotal += line_total
        items_out.append(
            {
                "product_id": p["id"],
                "name": p["name"],
                "image": p["images"][0] if p["images"] else "",
                "price": p["price"],
                "mrp": p["mrp"],
                "quantity": it["quantity"],
                "line_total": line_total,
                "stock": p["stock"],
            }
        )
    shipping = 0.0 if subtotal >= 499 or subtotal == 0 else 49.0
    return {
        "items": items_out,
        "subtotal": round(subtotal, 2),
        "shipping": shipping,
        "total": round(subtotal + shipping, 2),
    }


@api.post("/cart/add")
async def add_to_cart(body: AddToCart, user=Depends(get_current_user)):
    product = await db.products.find_one({"id": body.product_id}, {"_id": 0})
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    cart = await db.carts.find_one({"user_id": user["id"]})
    if not cart:
        await db.carts.insert_one(
            {"user_id": user["id"], "items": [{"product_id": body.product_id, "quantity": body.quantity}]}
        )
    else:
        items = cart.get("items", [])
        found = False
        for it in items:
            if it["product_id"] == body.product_id:
                it["quantity"] += body.quantity
                found = True
                break
        if not found:
            items.append({"product_id": body.product_id, "quantity": body.quantity})
        await db.carts.update_one({"user_id": user["id"]}, {"$set": {"items": items}})
    return {"ok": True}


@api.put("/cart/{product_id}")
async def update_cart(product_id: str, body: UpdateCart, user=Depends(get_current_user)):
    cart = await db.carts.find_one({"user_id": user["id"]})
    if not cart:
        raise HTTPException(status_code=404, detail="Cart empty")
    items = cart.get("items", [])
    if body.quantity <= 0:
        items = [i for i in items if i["product_id"] != product_id]
    else:
        for it in items:
            if it["product_id"] == product_id:
                it["quantity"] = body.quantity
                break
    await db.carts.update_one({"user_id": user["id"]}, {"$set": {"items": items}})
    return {"ok": True}


@api.delete("/cart/{product_id}")
async def remove_from_cart(product_id: str, user=Depends(get_current_user)):
    await db.carts.update_one(
        {"user_id": user["id"]}, {"$pull": {"items": {"product_id": product_id}}}
    )
    return {"ok": True}


# ---------- Wishlist ----------
@api.get("/wishlist")
async def get_wishlist(user=Depends(get_current_user)):
    doc = await db.wishlists.find_one({"user_id": user["id"]}, {"_id": 0})
    pids = doc.get("product_ids", []) if doc else []
    if not pids:
        return []
    products = await db.products.find({"id": {"$in": pids}}, {"_id": 0}).to_list(500)
    return products


@api.post("/wishlist/{product_id}")
async def add_wishlist(product_id: str, user=Depends(get_current_user)):
    await db.wishlists.update_one(
        {"user_id": user["id"]},
        {"$addToSet": {"product_ids": product_id}},
        upsert=True,
    )
    return {"ok": True}


@api.delete("/wishlist/{product_id}")
async def remove_wishlist(product_id: str, user=Depends(get_current_user)):
    await db.wishlists.update_one(
        {"user_id": user["id"]}, {"$pull": {"product_ids": product_id}}
    )
    return {"ok": True}


# ---------- Addresses ----------
@api.get("/addresses", response_model=List[Address])
async def list_addresses(user=Depends(get_current_user)):
    docs = await db.addresses.find({"user_id": user["id"]}, {"_id": 0, "user_id": 0}).to_list(50)
    return docs


@api.post("/addresses", response_model=Address)
async def add_address(body: AddressIn, user=Depends(get_current_user)):
    addr = Address(**body.dict())
    doc = addr.dict()
    if body.is_default:
        await db.addresses.update_many(
            {"user_id": user["id"]}, {"$set": {"is_default": False}}
        )
    await db.addresses.insert_one({**doc, "user_id": user["id"]})
    return addr


@api.delete("/addresses/{address_id}")
async def del_address(address_id: str, user=Depends(get_current_user)):
    await db.addresses.delete_one({"user_id": user["id"], "id": address_id})
    return {"ok": True}


# ---------- Checkout / Orders ----------
@api.post("/checkout", response_model=Order)
async def checkout(body: CheckoutRequest, user=Depends(get_current_user)):
    cart = await db.carts.find_one({"user_id": user["id"]})
    if not cart or not cart.get("items"):
        raise HTTPException(status_code=400, detail="Cart is empty")
    address = await db.addresses.find_one(
        {"user_id": user["id"], "id": body.address_id}, {"_id": 0, "user_id": 0}
    )
    if not address:
        raise HTTPException(status_code=400, detail="Address not found")

    order_items: List[OrderItem] = []
    subtotal = 0.0
    for it in cart["items"]:
        p = await db.products.find_one({"id": it["product_id"]}, {"_id": 0})
        if not p:
            continue
        order_items.append(
            OrderItem(
                product_id=p["id"],
                name=p["name"],
                image=p["images"][0] if p["images"] else "",
                price=p["price"],
                quantity=it["quantity"],
            )
        )
        subtotal += p["price"] * it["quantity"]

    shipping = 0.0 if subtotal >= 499 else 49.0
    discount = 0.0
    coupon = None
    if body.coupon_code:
        c = body.coupon_code.upper()
        if c == "DIVINE10":
            discount = round(subtotal * 0.10, 2)
            coupon = c
        elif c == "FESTIVAL20":
            discount = round(subtotal * 0.20, 2)
            coupon = c
    total = round(subtotal + shipping - discount, 2)

    order_id = str(uuid.uuid4())
    order = Order(
        id=order_id,
        user_id=user["id"],
        items=order_items,
        subtotal=round(subtotal, 2),
        shipping=shipping,
        discount=discount,
        total=total,
        address=address,
        payment_method=body.payment_method,
        payment_status="paid" if body.payment_method != "cod" else "pending",
        status="placed",
        coupon_code=coupon,
        created_at=now_iso(),
    )
    await db.orders.insert_one(order.dict())
    # award loyalty points (1 point per ₹10 spent)
    points_earned = int(total // 10)
    if points_earned > 0:
        await db.users.update_one(
            {"id": user["id"]}, {"$inc": {"loyalty_points": points_earned}}
        )
    # clear cart
    await db.carts.update_one({"user_id": user["id"]}, {"$set": {"items": []}})
    return order


@api.get("/orders", response_model=List[Order])
async def my_orders(user=Depends(get_current_user)):
    docs = await db.orders.find({"user_id": user["id"]}, {"_id": 0}).sort("created_at", -1).to_list(200)
    return docs


@api.get("/orders/{order_id}", response_model=Order)
async def get_order(order_id: str, user=Depends(get_current_user)):
    doc = await db.orders.find_one({"user_id": user["id"], "id": order_id}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Order not found")
    return doc


@api.get("/")
async def root():
    return {"message": "Divine Puja Store API"}


# ---------- Voice Search (Whisper STT) ----------
@api.post("/voice/transcribe")
async def voice_transcribe(audio: UploadFile = File(...), language: Optional[str] = Form(None)):
    api_key = os.environ.get("EMERGENT_LLM_KEY")
    if not api_key:
        raise HTTPException(status_code=503, detail="Voice service unavailable")
    # Validate basic extension
    name = (audio.filename or "audio.m4a").lower()
    ext = name.rsplit(".", 1)[-1] if "." in name else "m4a"
    allowed = {"mp3", "mp4", "mpeg", "mpga", "m4a", "wav", "webm"}
    if ext not in allowed:
        ext = "m4a"
    # Save to temp file (litellm needs a real file)
    import tempfile

    data = await audio.read()
    if len(data) > 25 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="Audio too large (max 25MB)")
    tmp = tempfile.NamedTemporaryFile(delete=False, suffix=f".{ext}")
    tmp.write(data)
    tmp.flush()
    tmp.close()
    try:
        from emergentintegrations.llm.openai.speech_to_text import OpenAISpeechToText
        stt = OpenAISpeechToText(api_key=api_key)
        with open(tmp.name, "rb") as fp:
            resp = await stt.transcribe(file=fp, model="whisper-1", response_format="json", language=language or None)
        # litellm returns object with .text or dict
        text = None
        if hasattr(resp, "text"):
            text = resp.text
        elif isinstance(resp, dict):
            text = resp.get("text")
        return {"text": (text or "").strip()}
    except Exception as e:
        logger.warning(f"Voice transcribe failed: {e}")
        raise HTTPException(status_code=500, detail=f"Transcription failed: {e}")
    finally:
        try:
            os.unlink(tmp.name)
        except Exception:
            pass


# ---------- Reviews ----------
@api.get("/products/{product_id}/reviews", response_model=List[Review])
async def list_reviews(product_id: str):
    docs = await db.reviews.find({"product_id": product_id}, {"_id": 0}).sort("created_at", -1).to_list(200)
    return docs


@api.post("/products/{product_id}/reviews", response_model=Review)
async def add_review(product_id: str, body: ReviewIn, user=Depends(get_current_user)):
    product = await db.products.find_one({"id": product_id})
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    review = Review(
        id=str(uuid.uuid4()),
        product_id=product_id,
        user_id=user["id"],
        user_name=user["name"],
        rating=body.rating,
        comment=body.comment.strip(),
        created_at=now_iso(),
    )
    await db.reviews.insert_one(review.dict())
    # recompute aggregate rating
    all_reviews = await db.reviews.find({"product_id": product_id}).to_list(1000)
    total = sum(r["rating"] for r in all_reviews)
    count = len(all_reviews)
    avg = round(total / count, 1) if count else 0
    await db.products.update_one(
        {"id": product_id},
        {"$set": {"rating": avg, "review_count": count}},
    )
    return review


# ---------- Loyalty & Referral ----------
@api.get("/loyalty")
async def get_loyalty(user=Depends(get_current_user)):
    return {
        "points": user.get("loyalty_points", 0),
        "referral_code": user.get("referral_code"),
        "tier": _tier_for(user.get("loyalty_points", 0)),
    }


def _tier_for(points: int) -> str:
    if points >= 1000:
        return "Diamond Devotee"
    if points >= 500:
        return "Gold Devotee"
    if points >= 100:
        return "Silver Devotee"
    return "Bronze Devotee"


# ---------- GST Invoice ----------
@api.get("/orders/{order_id}/invoice")
async def order_invoice(order_id: str, user=Depends(get_current_user)):
    order = await db.orders.find_one({"user_id": user["id"], "id": order_id}, {"_id": 0})
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    pdf = _build_invoice_pdf(order, user)
    return StreamingResponse(
        io.BytesIO(pdf),
        media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename=invoice-{order_id[:8]}.pdf"},
    )


def _build_invoice_pdf(order: dict, user: dict) -> bytes:
    from reportlab.lib.pagesizes import A4
    from reportlab.lib import colors
    from reportlab.lib.units import mm
    from reportlab.pdfgen import canvas

    buf = io.BytesIO()
    c = canvas.Canvas(buf, pagesize=A4)
    w, h = A4
    # Header
    c.setFillColorRGB(1, 0.6, 0.2)
    c.rect(0, h - 80, w, 80, fill=1, stroke=0)
    c.setFillColor(colors.white)
    c.setFont("Helvetica-Bold", 22)
    c.drawString(20 * mm, h - 50, "Divine Puja Store")
    c.setFont("Helvetica", 10)
    c.drawString(20 * mm, h - 65, "GST Invoice · Sacred items for a blessed life")

    c.setFillColor(colors.black)
    y = h - 110
    c.setFont("Helvetica-Bold", 11)
    c.drawString(20 * mm, y, f"Invoice #: {order['id'][:8].upper()}")
    c.drawRightString(w - 20 * mm, y, f"Date: {order['created_at'][:10]}")
    y -= 15
    c.setFont("Helvetica", 10)
    c.drawString(20 * mm, y, f"Customer: {user['name']} ({user['email']})")

    # Address
    y -= 25
    c.setFont("Helvetica-Bold", 10)
    c.drawString(20 * mm, y, "Ship To:")
    c.setFont("Helvetica", 9)
    a = order["address"]
    y -= 12
    c.drawString(20 * mm, y, f"{a['full_name']} · {a['phone']}")
    y -= 11
    c.drawString(20 * mm, y, f"{a['line1']}{(', ' + a['line2']) if a.get('line2') else ''}")
    y -= 11
    c.drawString(20 * mm, y, f"{a['city']}, {a['state']} - {a['pincode']}")

    # Items table
    y -= 30
    c.setFont("Helvetica-Bold", 10)
    c.setFillColorRGB(0.95, 0.9, 0.8)
    c.rect(20 * mm, y - 4, w - 40 * mm, 16, fill=1, stroke=0)
    c.setFillColor(colors.black)
    c.drawString(22 * mm, y + 2, "Item")
    c.drawString(110 * mm, y + 2, "Qty")
    c.drawString(130 * mm, y + 2, "Rate")
    c.drawRightString(w - 22 * mm, y + 2, "Amount")
    y -= 18
    c.setFont("Helvetica", 9)
    for it in order["items"]:
        line = it["name"][:55]
        c.drawString(22 * mm, y, line)
        c.drawString(110 * mm, y, str(it["quantity"]))
        c.drawString(130 * mm, y, f"Rs.{it['price']}")
        c.drawRightString(w - 22 * mm, y, f"Rs.{it['price'] * it['quantity']:.2f}")
        y -= 14

    # Totals
    y -= 10
    c.setStrokeColor(colors.grey)
    c.line(20 * mm, y, w - 20 * mm, y)
    y -= 16

    def row(label, value, bold=False):
        nonlocal y
        c.setFont("Helvetica-Bold" if bold else "Helvetica", 10 if bold else 9)
        c.drawRightString(150 * mm, y, label)
        c.drawRightString(w - 22 * mm, y, value)
        y -= 14

    row("Subtotal", f"Rs.{order['subtotal']:.2f}")
    row("Shipping", "FREE" if order["shipping"] == 0 else f"Rs.{order['shipping']:.2f}")
    if order.get("discount"):
        row(f"Discount ({order.get('coupon_code') or ''})", f"- Rs.{order['discount']:.2f}")
    # GST split (18% inclusive assumption)
    sub = order["subtotal"]
    gst = round(sub - sub / 1.18, 2)
    row("Includes GST (18%)", f"Rs.{gst:.2f}")
    row("Grand Total", f"Rs.{order['total']:.2f}", bold=True)

    # Footer
    c.setFont("Helvetica-Oblique", 8)
    c.setFillColor(colors.grey)
    c.drawString(20 * mm, 20 * mm, "Thank you for shopping with Divine Puja Store. May your prayers be blessed.")
    c.drawRightString(w - 20 * mm, 20 * mm, f"Payment: {order['payment_method'].upper()} · {order['payment_status'].upper()}")
    c.showPage()
    c.save()
    return buf.getvalue()


# ---------- Admin Endpoints ----------
@api.get("/admin/stats")
async def admin_stats(_=Depends(get_current_admin)):
    orders = await db.orders.find({}, {"_id": 0}).to_list(5000)
    users = await db.users.count_documents({})
    products = await db.products.count_documents({})
    revenue = sum(o["total"] for o in orders)
    delivered = sum(1 for o in orders if o["status"] == "delivered")
    pending = sum(1 for o in orders if o["status"] in ("placed", "confirmed", "shipped", "out_for_delivery"))
    # last 7 days revenue
    by_day: dict = {}
    for o in orders:
        d = o["created_at"][:10]
        by_day[d] = round(by_day.get(d, 0) + o["total"], 2)
    daily = [{"date": k, "revenue": v} for k, v in sorted(by_day.items())][-7:]
    # top categories
    by_cat: dict = {}
    for o in orders:
        for it in o["items"]:
            p = await db.products.find_one({"id": it["product_id"]}, {"_id": 0, "category_name": 1})
            cat = p["category_name"] if p else "Unknown"
            by_cat[cat] = by_cat.get(cat, 0) + it["price"] * it["quantity"]
    top_categories = sorted(
        [{"name": k, "revenue": round(v, 2)} for k, v in by_cat.items()],
        key=lambda x: -x["revenue"],
    )[:5]
    return {
        "total_revenue": round(revenue, 2),
        "total_orders": len(orders),
        "delivered_orders": delivered,
        "pending_orders": pending,
        "total_users": users,
        "total_products": products,
        "daily_revenue": daily,
        "top_categories": top_categories,
    }


@api.get("/admin/orders", response_model=List[Order])
async def admin_list_orders(_=Depends(get_current_admin)):
    docs = await db.orders.find({}, {"_id": 0}).sort("created_at", -1).to_list(500)
    return docs


@api.put("/admin/orders/{order_id}/status", response_model=Order)
async def admin_update_order(order_id: str, body: OrderStatusUpdate, _=Depends(get_current_admin)):
    valid = {"placed", "confirmed", "shipped", "out_for_delivery", "delivered", "cancelled"}
    if body.status not in valid:
        raise HTTPException(status_code=400, detail="Invalid status")
    await db.orders.update_one({"id": order_id}, {"$set": {"status": body.status}})
    doc = await db.orders.find_one({"id": order_id}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Order not found")
    return doc


@api.post("/admin/products", response_model=Product)
async def admin_create_product(body: ProductIn, _=Depends(get_current_admin)):
    cat = await db.categories.find_one({"id": body.category_id}, {"_id": 0})
    if not cat:
        raise HTTPException(status_code=400, detail="Invalid category")
    pid = "prod-" + uuid.uuid4().hex[:8]
    discount = int(((body.mrp - body.price) / body.mrp) * 100) if body.mrp > body.price else 0
    doc = {
        "id": pid,
        "name": body.name,
        "slug": body.name.lower().replace(" ", "-"),
        "category_id": body.category_id,
        "category_name": cat["name"],
        "price": body.price,
        "mrp": body.mrp,
        "discount_percent": discount,
        "description": body.description,
        "images": body.images or ["https://images.unsplash.com/photo-1623082574085-1b8b6d6f7a36?w=800"],
        "rating": 0.0,
        "review_count": 0,
        "stock": body.stock,
        "is_featured": body.is_featured,
        "is_trending": body.is_trending,
        "is_best_seller": body.is_best_seller,
        "is_bundle": body.is_bundle,
        "festival": body.festival,
        "bundle_items": body.bundle_items,
        "tags": body.tags,
    }
    await db.products.insert_one(doc)
    doc.pop("_id", None)
    return doc


@api.put("/admin/products/{product_id}", response_model=Product)
async def admin_update_product(product_id: str, body: ProductIn, _=Depends(get_current_admin)):
    cat = await db.categories.find_one({"id": body.category_id}, {"_id": 0})
    if not cat:
        raise HTTPException(status_code=400, detail="Invalid category")
    discount = int(((body.mrp - body.price) / body.mrp) * 100) if body.mrp > body.price else 0
    update = {
        "name": body.name,
        "slug": body.name.lower().replace(" ", "-"),
        "category_id": body.category_id,
        "category_name": cat["name"],
        "price": body.price,
        "mrp": body.mrp,
        "discount_percent": discount,
        "description": body.description,
        "images": body.images,
        "stock": body.stock,
        "is_featured": body.is_featured,
        "is_trending": body.is_trending,
        "is_best_seller": body.is_best_seller,
        "is_bundle": body.is_bundle,
        "festival": body.festival,
        "bundle_items": body.bundle_items,
        "tags": body.tags,
    }
    await db.products.update_one({"id": product_id}, {"$set": update})
    doc = await db.products.find_one({"id": product_id}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Product not found")
    return doc


@api.delete("/admin/products/{product_id}")
async def admin_delete_product(product_id: str, _=Depends(get_current_admin)):
    await db.products.delete_one({"id": product_id})
    return {"ok": True}


@api.post("/admin/quotes")
async def admin_add_quote(body: dict, _=Depends(get_current_admin)):
    q = {
        "id": "q-" + uuid.uuid4().hex[:6],
        "text": body.get("text", ""),
        "author": body.get("author", "Sacred Wisdom"),
    }
    await db.quotes.insert_one(q)
    q.pop("_id", None)
    return q


@api.delete("/admin/quotes/{quote_id}")
async def admin_del_quote(quote_id: str, _=Depends(get_current_admin)):
    await db.quotes.delete_one({"id": quote_id})
    return {"ok": True}


# ---------- Seed Data ----------
SEED_CATEGORIES = [
    {"id": "cat-puja-samagri", "name": "Puja Samagri", "slug": "puja-samagri", "icon": "🪔", "image": "https://images.unsplash.com/photo-1623082574085-1b8b6d6f7a36?w=400"},
    {"id": "cat-agarbatti", "name": "Agarbatti & Dhoop", "slug": "agarbatti", "icon": "🕯️", "image": "https://images.unsplash.com/photo-1602928298849-325cec8771c0?w=400"},
    {"id": "cat-diyas", "name": "Diyas & Lamps", "slug": "diyas", "icon": "🪔", "image": "https://images.unsplash.com/photo-1604423481956-9deb84e0a90c?w=400"},
    {"id": "cat-idols", "name": "God Idols", "slug": "idols", "icon": "🕉️", "image": "https://images.unsplash.com/photo-1604608672516-4d3015565a8f?w=400"},
    {"id": "cat-rudraksha", "name": "Rudraksha & Malas", "slug": "rudraksha", "icon": "📿", "image": "https://images.unsplash.com/photo-1611078489935-0cb964de46d6?w=400"},
    {"id": "cat-yantras", "name": "Yantras", "slug": "yantras", "icon": "🔱", "image": "https://images.unsplash.com/photo-1518609878373-06d740f60d8b?w=400"},
    {"id": "cat-books", "name": "Holy Books", "slug": "books", "icon": "📖", "image": "https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=400"},
    {"id": "cat-festival", "name": "Festival Kits", "slug": "festival", "icon": "🎁", "image": "https://images.unsplash.com/photo-1604423481956-9deb84e0a90c?w=400"},
]


def _p(idx, name, cat_id, cat_name, price, mrp, desc, imgs, rating, reviews, stock, tags, trending=False, best=False, feat=False, bundle=False, festival=None, bundle_items=None):
    return {
        "id": f"prod-{idx}",
        "name": name,
        "slug": name.lower().replace(" ", "-"),
        "category_id": cat_id,
        "category_name": cat_name,
        "price": price,
        "mrp": mrp,
        "discount_percent": int(((mrp - price) / mrp) * 100) if mrp > price else 0,
        "description": desc,
        "images": imgs,
        "rating": rating,
        "review_count": reviews,
        "stock": stock,
        "is_trending": trending,
        "is_best_seller": best,
        "is_featured": feat,
        "is_bundle": bundle,
        "festival": festival,
        "bundle_items": bundle_items or [],
        "tags": tags,
    }


SEED_PRODUCTS = [
    _p(1, "Premium Brass Diya Set (Pack of 5)", "cat-diyas", "Diyas & Lamps", 349, 599,
       "Handcrafted traditional brass diyas, perfect for daily puja and festival lighting. Long-lasting and elegant design.",
       ["https://images.unsplash.com/photo-1604423481956-9deb84e0a90c?w=800", "https://images.unsplash.com/photo-1604608672516-4d3015565a8f?w=800"],
       4.7, 234, 50, ["diya", "brass", "festival", "diwali"], trending=True, best=True, feat=True),
    _p(2, "Sandalwood Agarbatti (100 Sticks)", "cat-agarbatti", "Agarbatti & Dhoop", 149, 249,
       "Pure sandalwood incense sticks made with natural ingredients. Long-lasting fragrance for divine ambience.",
       ["https://images.unsplash.com/photo-1602928298849-325cec8771c0?w=800"],
       4.6, 512, 200, ["incense", "sandalwood", "agarbatti"], trending=True, best=True),
    _p(3, "Complete Puja Thali Set", "cat-puja-samagri", "Puja Samagri", 899, 1499,
       "Traditional brass puja thali with all essential items: kalash, diya, bell, agarbatti stand, kumkum holder.",
       ["https://images.unsplash.com/photo-1680491026542-a99730a0e235?w=800"],
       4.8, 178, 30, ["thali", "puja", "brass", "complete"], feat=True, best=True),
    _p(4, "Marble Ganesha Idol (6 inch)", "cat-idols", "God Idols", 1299, 1999,
       "Beautifully carved white marble idol of Lord Ganesha. Perfect for home temple and office.",
       ["https://images.unsplash.com/photo-1604608672516-4d3015565a8f?w=800"],
       4.9, 89, 25, ["ganesha", "idol", "marble"], trending=True, feat=True),
    _p(5, "5 Mukhi Rudraksha Mala (108 Beads)", "cat-rudraksha", "Rudraksha & Malas", 599, 999,
       "Authentic 5 Mukhi Rudraksha mala with 108 beads. Energized and ready for japa and meditation.",
       ["https://images.unsplash.com/photo-1611078489935-0cb964de46d6?w=800"],
       4.7, 321, 100, ["rudraksha", "mala", "meditation"], best=True),
    _p(6, "Tulsi Mala (108 Beads)", "cat-rudraksha", "Rudraksha & Malas", 249, 399,
       "Sacred Tulsi mala for chanting and devotion. Made from genuine Tulsi wood.",
       ["https://images.unsplash.com/photo-1611078489935-0cb964de46d6?w=800"],
       4.6, 198, 150, ["tulsi", "mala"]),
    _p(7, "Camphor (Kapur) 100g", "cat-puja-samagri", "Puja Samagri", 199, 299,
       "Pure camphor tablets for aarti and havan. Natural and pleasant fragrance.",
       ["https://images.unsplash.com/photo-1623082574085-1b8b6d6f7a36?w=800"],
       4.5, 412, 300, ["camphor", "kapur", "aarti"]),
    _p(8, "Cotton Wicks for Diya (Pack of 100)", "cat-puja-samagri", "Puja Samagri", 49, 99,
       "Pure cotton wicks (batti) for diya and aarti. Long burning time.",
       ["https://images.unsplash.com/photo-1604423481956-9deb84e0a90c?w=800"],
       4.4, 687, 500, ["wicks", "cotton", "batti"]),
    _p(9, "Sri Yantra (Copper)", "cat-yantras", "Yantras", 799, 1299,
       "Authentic Sri Yantra crafted in pure copper. Brings prosperity and positive energy.",
       ["https://images.unsplash.com/photo-1518609878373-06d740f60d8b?w=800"],
       4.8, 156, 40, ["yantra", "sri", "copper"], feat=True),
    _p(10, "Bhagavad Gita (English-Hindi)", "cat-books", "Holy Books", 299, 499,
        "The eternal wisdom of Lord Krishna. Bilingual edition with detailed commentary.",
        ["https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=800"],
        4.9, 1024, 80, ["gita", "bhagavad", "book"], best=True),
    _p(11, "Diwali Festival Puja Kit", "cat-festival", "Festival Kits", 1499, 2299,
        "Complete Diwali puja kit with diyas, agarbatti, kumkum, akshat, sweets bowl, lakshmi idol & more.",
        ["https://images.unsplash.com/photo-1604423481956-9deb84e0a90c?w=800"],
        4.8, 267, 35, ["diwali", "festival", "kit"], trending=True, feat=True,
        bundle=True, festival="diwali",
        bundle_items=["12 Diyas", "Sandalwood Agarbatti", "Kumkum & Akshat", "Lakshmi Idol", "Camphor", "Festival Sweets Bowl"]),
    _p(12, "Brass Hanging Lamp (Akhand Jyot)", "cat-diyas", "Diyas & Lamps", 749, 1199,
        "Traditional brass hanging lamp for continuous burning. Suitable for daily worship.",
        ["https://images.unsplash.com/photo-1604423481956-9deb84e0a90c?w=800"],
        4.6, 92, 45, ["akhand", "jyot", "brass"]),
    _p(13, "Loban Dhoop Cones (Pack of 50)", "cat-agarbatti", "Agarbatti & Dhoop", 179, 299,
        "Premium Loban dhoop cones for purification and divine ambience.",
        ["https://images.unsplash.com/photo-1602928298849-325cec8771c0?w=800"],
        4.5, 198, 200, ["loban", "dhoop"]),
    _p(14, "Goddess Lakshmi Idol (Brass)", "cat-idols", "God Idols", 1899, 2799,
        "Hand-finished brass idol of Goddess Lakshmi. Brings wealth and prosperity.",
        ["https://images.unsplash.com/photo-1604608672516-4d3015565a8f?w=800"],
        4.8, 134, 20, ["lakshmi", "idol", "brass"], feat=True),
    _p(15, "Hanuman Chalisa (Pocket)", "cat-books", "Holy Books", 49, 99,
        "Pocket-sized Hanuman Chalisa with translation. Daily companion for devotion.",
        ["https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=800"],
        4.9, 1452, 500, ["hanuman", "chalisa", "book"], best=True, trending=True),
    _p(16, "Roli Chawal (Kumkum & Akshat) Set", "cat-puja-samagri", "Puja Samagri", 79, 149,
        "Pure kumkum and rice (akshat) for tilak ceremony. Essential for every puja.",
        ["https://images.unsplash.com/photo-1623082574085-1b8b6d6f7a36?w=800"],
        4.5, 389, 400, ["kumkum", "roli", "akshat"]),
    _p(17, "Navratri Devi Puja Bundle", "cat-festival", "Festival Kits", 1899, 2999,
        "Complete 9-day Navratri Devi puja bundle with Durga idol, kalash, red chunari, akhand jyot, sindoor and prasad items.",
        ["https://images.unsplash.com/photo-1604608672516-4d3015565a8f?w=800"],
        4.9, 145, 25, ["navratri", "durga", "festival", "kit"], trending=True, feat=True,
        bundle=True, festival="navratri",
        bundle_items=["Durga Idol", "Brass Kalash", "Red Chunari", "Akhand Jyot", "Sindoor", "Akshat & Roli", "Coconut", "Prasad Dabba"]),
    _p(18, "Holi Special Pichkari & Gulal Kit", "cat-festival", "Festival Kits", 599, 999,
        "Eco-friendly herbal gulal in 6 vibrant colors with traditional pichkari and water balloons. Safe for all skin types.",
        ["https://images.unsplash.com/photo-1604423481956-9deb84e0a90c?w=800"],
        4.7, 198, 80, ["holi", "festival", "gulal"], feat=True,
        bundle=True, festival="holi",
        bundle_items=["6 Herbal Gulal Packets", "Traditional Pichkari", "Water Balloons (Pack of 50)", "Thandai Mix"]),
    _p(19, "Complete Daily Puja Starter Bundle", "cat-puja-samagri", "Puja Samagri", 999, 1599,
        "Everything you need to start your daily puja practice. Save 37% vs buying individually.",
        ["https://images.unsplash.com/photo-1680491026542-a99730a0e235?w=800"],
        4.8, 312, 60, ["bundle", "starter", "daily"], best=True, feat=True,
        bundle=True,
        bundle_items=["Brass Puja Thali", "5 Brass Diyas", "100 Cotton Wicks", "Sandalwood Agarbatti", "Camphor 50g", "Kumkum & Akshat", "Pure Ghee 200ml"]),
]

SEED_QUOTES = [
    {"id": "q1", "text": "Faith is the bridge between prayers and miracles.", "author": "Sacred Wisdom"},
    {"id": "q2", "text": "Where devotion exists, divine blessings follow.", "author": "Ancient Vedas"},
    {"id": "q3", "text": "Serve with purity, pray with sincerity.", "author": "Bhagavad Gita"},
    {"id": "q4", "text": "Om Namah Shivaya — The eternal sound of the universe.", "author": "Lord Shiva"},
    {"id": "q5", "text": "Jai Shri Ram — Victory to truth and dharma.", "author": "Ramayana"},
    {"id": "q6", "text": "Hare Krishna — Surrender to the divine love.", "author": "Bhagavad Gita"},
    {"id": "q7", "text": "The soul is neither born nor does it die.", "author": "Bhagavad Gita 2.20"},
    {"id": "q8", "text": "You have the right to perform your duty, but not to the fruits of action.", "author": "Bhagavad Gita 2.47"},
    {"id": "q9", "text": "When meditation is mastered, the mind is unwavering like the flame of a lamp.", "author": "Bhagavad Gita 6.19"},
    {"id": "q10", "text": "Truth alone triumphs — Satyameva Jayate.", "author": "Mundaka Upanishad"},
]

SEED_DEITIES = [
    {"id": "d1", "name": "Lord Ganesha", "image": "https://images.unsplash.com/photo-1604608672516-4d3015565a8f?w=800", "mantra": "Om Gan Ganapataye Namaha"},
    {"id": "d2", "name": "Lord Shiva", "image": "https://images.unsplash.com/photo-1604608672516-4d3015565a8f?w=800", "mantra": "Om Namah Shivaya"},
    {"id": "d3", "name": "Lord Krishna", "image": "https://images.unsplash.com/photo-1604608672516-4d3015565a8f?w=800", "mantra": "Hare Krishna Hare Rama"},
    {"id": "d4", "name": "Lord Rama", "image": "https://images.unsplash.com/photo-1604608672516-4d3015565a8f?w=800", "mantra": "Jai Shri Ram"},
    {"id": "d5", "name": "Goddess Lakshmi", "image": "https://images.unsplash.com/photo-1604608672516-4d3015565a8f?w=800", "mantra": "Om Shreem Mahalakshmiyei Namah"},
    {"id": "d6", "name": "Goddess Durga", "image": "https://images.unsplash.com/photo-1604608672516-4d3015565a8f?w=800", "mantra": "Om Dum Durgayei Namah"},
    {"id": "d7", "name": "Lord Hanuman", "image": "https://images.unsplash.com/photo-1604608672516-4d3015565a8f?w=800", "mantra": "Om Hanumate Namah"},
]

SEED_VIDEOS = [
    {"id": "v1", "title": "Morning Aarti — Om Jai Jagdish Hare", "thumbnail": "https://images.unsplash.com/photo-1604423481956-9deb84e0a90c?w=800", "url": "https://www.youtube.com/watch?v=Aarti1", "category": "Aarti"},
    {"id": "v2", "title": "Hanuman Chalisa — Powerful Bhajan", "thumbnail": "https://images.unsplash.com/photo-1604608672516-4d3015565a8f?w=800", "url": "https://www.youtube.com/watch?v=Hanuman1", "category": "Bhajan"},
    {"id": "v3", "title": "Krishna Bhajan — Govind Bolo", "thumbnail": "https://images.unsplash.com/photo-1604608672516-4d3015565a8f?w=800", "url": "https://www.youtube.com/watch?v=Krishna1", "category": "Bhajan"},
    {"id": "v4", "title": "Shiva Tandav Stotram", "thumbnail": "https://images.unsplash.com/photo-1604608672516-4d3015565a8f?w=800", "url": "https://www.youtube.com/watch?v=Shiva1", "category": "Mantra"},
    {"id": "v5", "title": "Lakshmi Aarti — Om Jai Lakshmi Mata", "thumbnail": "https://images.unsplash.com/photo-1604423481956-9deb84e0a90c?w=800", "url": "https://www.youtube.com/watch?v=Lakshmi1", "category": "Aarti"},
    {"id": "v6", "title": "Sacred Temple Tour — Tirupati", "thumbnail": "https://images.unsplash.com/photo-1604608672516-4d3015565a8f?w=800", "url": "https://www.youtube.com/watch?v=Temple1", "category": "Temple"},
]


@app.on_event("startup")
async def seed_data():
    if await db.categories.count_documents({}) == 0:
        await db.categories.insert_many(SEED_CATEGORIES)
        logger.info("Seeded categories")
    if await db.products.count_documents({}) == 0:
        await db.products.insert_many(SEED_PRODUCTS)
        logger.info("Seeded products")
    else:
        # Patch existing products without bundle/festival/preorder fields, and add new seed products
        await db.products.update_many(
            {"is_bundle": {"$exists": False}},
            {"$set": {"is_bundle": False, "festival": None, "bundle_items": []}},
        )
        await db.products.update_many(
            {"is_preorder": {"$exists": False}},
            {"$set": {"is_preorder": False, "preorder_discount_percent": 0, "available_from": None}},
        )
        existing_ids = {p["id"] async for p in db.products.find({}, {"id": 1})}
        for sp in SEED_PRODUCTS:
            if sp["id"] not in existing_ids:
                await db.products.insert_one(sp)
            elif sp.get("is_bundle") or sp.get("festival"):
                # ensure seed bundles/festival products reflect latest fields
                await db.products.update_one(
                    {"id": sp["id"]},
                    {"$set": {
                        "is_bundle": sp.get("is_bundle", False),
                        "festival": sp.get("festival"),
                        "bundle_items": sp.get("bundle_items", []),
                    }},
                )
        # Mark Diwali + Navratri kits as pre-order with extra discount
        from datetime import datetime as _dt, timedelta as _td
        diwali_date = (_dt.now(timezone.utc) + _td(days=90)).date().isoformat()
        navratri_date = (_dt.now(timezone.utc) + _td(days=45)).date().isoformat()
        await db.products.update_one(
            {"id": "prod-11"},
            {"$set": {"is_preorder": True, "preorder_discount_percent": 25, "available_from": diwali_date}},
        )
        await db.products.update_one(
            {"id": "prod-17"},
            {"$set": {"is_preorder": True, "preorder_discount_percent": 30, "available_from": navratri_date}},
        )
    if await db.quotes.count_documents({}) == 0:
        await db.quotes.insert_many(SEED_QUOTES)
        logger.info("Seeded quotes")
    if await db.deities.count_documents({}) == 0:
        await db.deities.insert_many(SEED_DEITIES)
        logger.info("Seeded deities")
    if await db.videos.count_documents({}) == 0:
        await db.videos.insert_many(SEED_VIDEOS)
        logger.info("Seeded videos")
    # Seed admin user
    admin_email = "admin@divine.com"
    if await db.users.count_documents({"email": admin_email}) == 0:
        await db.users.insert_one({
            "id": str(uuid.uuid4()),
            "name": "Divine Admin",
            "email": admin_email,
            "phone": None,
            "password": hash_password("admin123"),
            "is_admin": True,
            "loyalty_points": 0,
            "referral_code": "ADMIN",
            "created_at": now_iso(),
        })
        logger.info("Seeded admin user")
    # Backfill existing users with new fields
    await db.users.update_many(
        {"loyalty_points": {"$exists": False}},
        {"$set": {"loyalty_points": 0, "is_admin": False}},
    )
    async for u in db.users.find({"referral_code": {"$exists": False}}, {"id": 1}):
        await db.users.update_one(
            {"id": u["id"]},
            {"$set": {"referral_code": "REF" + uuid.uuid4().hex[:6].upper()}},
        )


app.include_router(api)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s")
logger = logging.getLogger(__name__)


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
