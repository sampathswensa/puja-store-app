"""Divine Puja Store - Phase 2 Backend Tests.

Covers: AI daily quote, festival bundles, product reviews, loyalty/referral,
Google auth (negative), GST invoice PDF, admin endpoints (stats/orders/products).
"""
import os
import uuid
import pytest
import requests

BASE_URL = os.environ.get("EXPO_PUBLIC_BACKEND_URL", "https://puja-ecommerce-hub.preview.emergentagent.com").rstrip("/")
API = f"{BASE_URL}/api"

CUSTOMER_EMAIL = f"phase2_{uuid.uuid4().hex[:8]}@divine.com"
CUSTOMER_PWD = "divine123"
ADMIN_EMAIL = "admin@divine.com"
ADMIN_PWD = "admin123"

session = requests.Session()
session.headers.update({"Content-Type": "application/json"})
state: dict = {}


def auth(token):
    return {"Authorization": f"Bearer {token}"}


# ---------- Bootstrap (customer + admin login) ----------
class TestBootstrap:
    def test_customer_signup(self):
        r = session.post(f"{API}/auth/signup", json={
            "name": "Phase2 Devotee", "email": CUSTOMER_EMAIL,
            "password": CUSTOMER_PWD, "phone": "9000000000"
        })
        assert r.status_code == 200, r.text
        data = r.json()
        state["cust_token"] = data["token"]
        state["cust_user"] = data["user"]
        # New user should have a referral_code generated
        assert data["user"].get("referral_code", "").startswith("REF"), data["user"]
        assert data["user"]["loyalty_points"] == 0

    def test_admin_login(self):
        r = session.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PWD})
        assert r.status_code == 200, r.text
        data = r.json()
        assert data["user"]["is_admin"] is True
        state["admin_token"] = data["token"]


# ---------- AI Daily Quote ----------
class TestAIQuote:
    def test_quote_of_day(self):
        r = session.get(f"{API}/spiritual/quote-of-day", timeout=30)
        assert r.status_code == 200, r.text
        data = r.json()
        assert data.get("text"), data
        assert data.get("author"), data
        state["quote_id"] = data["id"]
        # AI-cached ones use "ai-YYYY-MM-DD"; fallback uses seeded ids "qN"
        assert isinstance(data["id"], str) and len(data["id"]) > 0

    def test_quote_cached_on_second_call(self):
        # second call must return same id (cached or seed-stable)
        r = session.get(f"{API}/spiritual/quote-of-day", timeout=15)
        assert r.status_code == 200
        assert r.json()["id"] == state["quote_id"]


# ---------- Festival Bundles ----------
class TestBundles:
    def test_list_bundles(self):
        r = session.get(f"{API}/products", params={"bundle": "true"})
        assert r.status_code == 200
        bundles = r.json()
        assert len(bundles) >= 4, f"Expected 4 bundles, got {len(bundles)}"
        for b in bundles:
            assert b["is_bundle"] is True
            assert isinstance(b.get("bundle_items"), list) and len(b["bundle_items"]) > 0

    def test_diwali_festival(self):
        r = session.get(f"{API}/products", params={"festival": "diwali"})
        assert r.status_code == 200
        items = r.json()
        assert len(items) >= 1
        assert all(p["festival"] == "diwali" for p in items)
        # store one bundle id for review test
        state["bundle_pid"] = items[0]["id"]

    def test_navratri_festival(self):
        r = session.get(f"{API}/products", params={"festival": "navratri"})
        assert r.status_code == 200
        items = r.json()
        assert len(items) >= 1
        assert all(p["festival"] == "navratri" for p in items)

    def test_holi_festival(self):
        r = session.get(f"{API}/products", params={"festival": "holi"})
        assert r.status_code == 200
        items = r.json()
        assert len(items) >= 1


# ---------- Reviews ----------
class TestReviews:
    def test_add_review_requires_auth(self):
        r = session.post(f"{API}/products/prod-1/reviews", json={"rating": 5, "comment": "x"})
        assert r.status_code == 401

    def test_add_review(self):
        r = session.post(
            f"{API}/products/prod-1/reviews",
            json={"rating": 5, "comment": "Beautiful brass diyas! Long lasting."},
            headers=auth(state["cust_token"]),
        )
        assert r.status_code == 200, r.text
        rev = r.json()
        assert rev["rating"] == 5
        assert rev["product_id"] == "prod-1"
        assert rev["user_name"]
        state["review_id"] = rev["id"]

    def test_review_invalid_rating(self):
        r = session.post(
            f"{API}/products/prod-1/reviews",
            json={"rating": 10, "comment": "bad"},
            headers=auth(state["cust_token"]),
        )
        assert r.status_code == 422  # Pydantic validation

    def test_list_reviews(self):
        r = session.get(f"{API}/products/prod-1/reviews")
        assert r.status_code == 200
        reviews = r.json()
        assert any(rv["id"] == state["review_id"] for rv in reviews)

    def test_product_aggregate_updated(self):
        r = session.get(f"{API}/products/prod-1")
        assert r.status_code == 200
        p = r.json()
        # review_count should be >= 1 after our insert
        assert p["review_count"] >= 1
        assert 0 < p["rating"] <= 5

    def test_review_for_unknown_product(self):
        r = session.post(
            f"{API}/products/nope-xxx/reviews",
            json={"rating": 4, "comment": "x"},
            headers=auth(state["cust_token"]),
        )
        assert r.status_code == 404


# ---------- Loyalty / Referral ----------
class TestLoyalty:
    def test_loyalty_initial(self):
        r = session.get(f"{API}/loyalty", headers=auth(state["cust_token"]))
        assert r.status_code == 200, r.text
        data = r.json()
        assert data["points"] == 0
        assert data["tier"] == "Bronze Devotee"
        assert data["referral_code"].startswith("REF")
        state["initial_points"] = data["points"]

    def test_loyalty_points_awarded_after_checkout(self):
        # Create address
        addr_body = {
            "full_name": "Phase2", "phone": "9999999999",
            "line1": "Temple Rd", "city": "Mumbai", "state": "MH",
            "pincode": "400001", "is_default": True,
        }
        ar = session.post(f"{API}/addresses", json=addr_body, headers=auth(state["cust_token"]))
        assert ar.status_code == 200, ar.text
        addr_id = ar.json()["id"]
        state["addr_id"] = addr_id

        # Add ₹899 item -> free shipping, total=899, points=89
        session.post(f"{API}/cart/add", json={"product_id": "prod-3", "quantity": 1},
                     headers=auth(state["cust_token"]))
        co = session.post(f"{API}/checkout", json={
            "address_id": addr_id, "payment_method": "upi"
        }, headers=auth(state["cust_token"]))
        assert co.status_code == 200, co.text
        order = co.json()
        state["order_id"] = order["id"]
        expected_points = int(order["total"] // 10)

        r = session.get(f"{API}/loyalty", headers=auth(state["cust_token"]))
        assert r.status_code == 200
        new_points = r.json()["points"]
        assert new_points == state["initial_points"] + expected_points, (
            f"expected +{expected_points} but went {state['initial_points']}→{new_points}"
        )


# ---------- Google Auth (negative path only) ----------
class TestGoogleAuth:
    def test_google_invalid_session(self):
        r = session.post(f"{API}/auth/google", json={"session_token": "totally-invalid-xyz"})
        assert r.status_code == 401


# ---------- GST Invoice PDF ----------
class TestInvoicePDF:
    def test_invoice_requires_auth(self):
        oid = state.get("order_id", "any")
        r = session.get(f"{API}/orders/{oid}/invoice")
        assert r.status_code == 401

    def test_invoice_pdf(self):
        oid = state["order_id"]
        r = session.get(f"{API}/orders/{oid}/invoice", headers=auth(state["cust_token"]))
        assert r.status_code == 200, r.text
        assert r.headers.get("content-type", "").startswith("application/pdf"), r.headers
        # PDF magic number
        assert r.content[:4] == b"%PDF", r.content[:20]
        assert len(r.content) > 800  # should be a real document

    def test_invoice_other_user_404(self):
        # Another user's token shouldn't see this order
        r = session.get(f"{API}/orders/{state['order_id']}/invoice",
                        headers=auth(state["admin_token"]))
        # admin token still scoped by user_id, so order not found
        assert r.status_code == 404


# ---------- Admin Endpoints ----------
class TestAdmin:
    def test_admin_stats_forbidden_for_customer(self):
        r = session.get(f"{API}/admin/stats", headers=auth(state["cust_token"]))
        assert r.status_code == 403

    def test_admin_stats(self):
        r = session.get(f"{API}/admin/stats", headers=auth(state["admin_token"]))
        assert r.status_code == 200, r.text
        data = r.json()
        for k in ("total_revenue", "total_orders", "daily_revenue", "top_categories",
                  "total_users", "total_products"):
            assert k in data, f"missing {k}"
        assert isinstance(data["daily_revenue"], list)
        assert isinstance(data["top_categories"], list)
        assert data["total_orders"] >= 1
        assert data["total_revenue"] > 0

    def test_admin_orders_forbidden_for_customer(self):
        r = session.get(f"{API}/admin/orders", headers=auth(state["cust_token"]))
        assert r.status_code == 403

    def test_admin_orders_list(self):
        r = session.get(f"{API}/admin/orders", headers=auth(state["admin_token"]))
        assert r.status_code == 200
        orders = r.json()
        assert isinstance(orders, list)
        assert any(o["id"] == state["order_id"] for o in orders)

    def test_admin_update_order_status(self):
        r = session.put(
            f"{API}/admin/orders/{state['order_id']}/status",
            json={"status": "shipped"},
            headers=auth(state["admin_token"]),
        )
        assert r.status_code == 200, r.text
        assert r.json()["status"] == "shipped"
        # verify persistence via customer GET
        g = session.get(f"{API}/orders/{state['order_id']}", headers=auth(state["cust_token"]))
        assert g.status_code == 200
        assert g.json()["status"] == "shipped"

    def test_admin_update_order_invalid_status(self):
        r = session.put(
            f"{API}/admin/orders/{state['order_id']}/status",
            json={"status": "bogus"},
            headers=auth(state["admin_token"]),
        )
        assert r.status_code == 400

    def test_admin_create_product_forbidden(self):
        r = session.post(f"{API}/admin/products", json={
            "name": "TEST_X", "category_id": "cat-diyas", "price": 10, "mrp": 20, "description": "x"
        }, headers=auth(state["cust_token"]))
        assert r.status_code == 403

    def test_admin_crud_product(self):
        # CREATE
        body = {
            "name": f"TEST_Product_{uuid.uuid4().hex[:6]}",
            "category_id": "cat-diyas",
            "price": 199, "mrp": 299,
            "description": "Test product for admin CRUD",
            "stock": 10, "is_featured": True,
        }
        r = session.post(f"{API}/admin/products", json=body, headers=auth(state["admin_token"]))
        assert r.status_code == 200, r.text
        prod = r.json()
        assert prod["category_name"] == "Diyas & Lamps"
        assert prod["discount_percent"] == int(((299 - 199) / 299) * 100)
        pid = prod["id"]
        # VERIFY via GET
        g = session.get(f"{API}/products/{pid}")
        assert g.status_code == 200
        assert g.json()["name"] == body["name"]
        # UPDATE
        body["price"] = 149
        body["name"] = body["name"] + "_upd"
        u = session.put(f"{API}/admin/products/{pid}", json=body, headers=auth(state["admin_token"]))
        assert u.status_code == 200
        assert u.json()["price"] == 149
        # DELETE
        d = session.delete(f"{API}/admin/products/{pid}", headers=auth(state["admin_token"]))
        assert d.status_code == 200
        g2 = session.get(f"{API}/products/{pid}")
        assert g2.status_code == 404

    def test_admin_create_product_bad_category(self):
        r = session.post(f"{API}/admin/products", json={
            "name": "TEST_BadCat", "category_id": "cat-nope", "price": 1, "mrp": 2, "description": "x"
        }, headers=auth(state["admin_token"]))
        assert r.status_code == 400


# ---------- Cleanup ----------
def teardown_module(module):
    try:
        if state.get("addr_id"):
            session.delete(f"{API}/addresses/{state['addr_id']}", headers=auth(state["cust_token"]))
    except Exception:
        pass
