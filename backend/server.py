from fastapi import FastAPI, APIRouter, HTTPException, Depends, status, Header
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, EmailStr
from typing import List, Optional
import uuid
from datetime import datetime, timezone, timedelta
import bcrypt
import jwt as pyjwt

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
    tags: List[str] = []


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
        "created_at": now_iso(),
    }
    await db.users.insert_one(doc)
    token = make_token(user_id)
    return AuthResponse(
        token=token,
        user=UserOut(
            id=user_id,
            name=body.name,
            email=body.email.lower(),
            phone=body.phone,
            created_at=doc["created_at"],
        ),
    )


@api.post("/auth/login", response_model=AuthResponse)
async def login(body: UserLogin):
    user = await db.users.find_one({"email": body.email.lower()})
    if not user or not verify_password(body.password, user["password"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    token = make_token(user["id"])
    return AuthResponse(
        token=token,
        user=UserOut(
            id=user["id"],
            name=user["name"],
            email=user["email"],
            phone=user.get("phone"),
            created_at=user["created_at"],
        ),
    )


@api.get("/auth/me", response_model=UserOut)
async def me(user=Depends(get_current_user)):
    return UserOut(
        id=user["id"],
        name=user["name"],
        email=user["email"],
        phone=user.get("phone"),
        created_at=user["created_at"],
    )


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


def _p(idx, name, cat_id, cat_name, price, mrp, desc, imgs, rating, reviews, stock, tags, trending=False, best=False, feat=False):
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
        4.8, 267, 35, ["diwali", "festival", "kit"], trending=True, feat=True),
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
    if await db.quotes.count_documents({}) == 0:
        await db.quotes.insert_many(SEED_QUOTES)
        logger.info("Seeded quotes")
    if await db.deities.count_documents({}) == 0:
        await db.deities.insert_many(SEED_DEITIES)
        logger.info("Seeded deities")
    if await db.videos.count_documents({}) == 0:
        await db.videos.insert_many(SEED_VIDEOS)
        logger.info("Seeded videos")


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
