"""Divine Puja Store - End to End Backend Tests."""
import os
import uuid
import pytest
import requests

BASE_URL = os.environ.get("EXPO_PUBLIC_BACKEND_URL", "https://puja-ecommerce-hub.preview.emergentagent.com").rstrip("/")
API = f"{BASE_URL}/api"

# Generate unique email per test run to avoid existing user errors
TEST_EMAIL = f"test_{uuid.uuid4().hex[:8]}@divine.com"
TEST_PASSWORD = "divine123"
TEST_NAME = "Test Devotee"

session = requests.Session()
session.headers.update({"Content-Type": "application/json"})

state = {}


# ---------- Auth ----------
class TestAuth:
    def test_signup(self):
        r = session.post(f"{API}/auth/signup", json={
            "name": TEST_NAME, "email": TEST_EMAIL, "password": TEST_PASSWORD, "phone": "9999999999"
        })
        assert r.status_code == 200, r.text
        data = r.json()
        assert "token" in data and "user" in data
        assert data["user"]["email"] == TEST_EMAIL
        state["token"] = data["token"]
        state["user_id"] = data["user"]["id"]

    def test_signup_duplicate_email_fails(self):
        r = session.post(f"{API}/auth/signup", json={
            "name": TEST_NAME, "email": TEST_EMAIL, "password": TEST_PASSWORD
        })
        assert r.status_code == 400

    def test_login(self):
        r = session.post(f"{API}/auth/login", json={"email": TEST_EMAIL, "password": TEST_PASSWORD})
        assert r.status_code == 200
        assert "token" in r.json()

    def test_login_invalid(self):
        r = session.post(f"{API}/auth/login", json={"email": TEST_EMAIL, "password": "wrong"})
        assert r.status_code == 401

    def test_me_requires_token(self):
        r = session.get(f"{API}/auth/me")
        assert r.status_code == 401

    def test_me_with_token(self):
        r = session.get(f"{API}/auth/me", headers={"Authorization": f"Bearer {state['token']}"})
        assert r.status_code == 200
        assert r.json()["email"] == TEST_EMAIL


# ---------- Catalog ----------
class TestCatalog:
    def test_categories(self):
        r = session.get(f"{API}/categories")
        assert r.status_code == 200
        data = r.json()
        assert len(data) == 8
        assert all("id" in c and "name" in c for c in data)

    def test_products_all(self):
        r = session.get(f"{API}/products")
        assert r.status_code == 200
        data = r.json()
        assert len(data) == 16
        state["sample_product_id"] = data[0]["id"]

    def test_products_filter_trending(self):
        r = session.get(f"{API}/products", params={"trending": "true"})
        assert r.status_code == 200
        for p in r.json():
            assert p["is_trending"] is True

    def test_products_filter_best_seller(self):
        r = session.get(f"{API}/products", params={"best_seller": "true"})
        assert r.status_code == 200
        for p in r.json():
            assert p["is_best_seller"] is True

    def test_products_filter_category(self):
        r = session.get(f"{API}/products", params={"category": "cat-diyas"})
        assert r.status_code == 200
        data = r.json()
        assert len(data) > 0
        for p in data:
            assert p["category_id"] == "cat-diyas"

    def test_products_search(self):
        r = session.get(f"{API}/products", params={"q": "rudraksha"})
        assert r.status_code == 200
        assert len(r.json()) >= 1

    def test_get_single_product(self):
        r = session.get(f"{API}/products/{state['sample_product_id']}")
        assert r.status_code == 200
        assert r.json()["id"] == state["sample_product_id"]

    def test_get_product_not_found(self):
        r = session.get(f"{API}/products/nope-xxx")
        assert r.status_code == 404


# ---------- Spiritual ----------
class TestSpiritual:
    def test_quote_of_day(self):
        r = session.get(f"{API}/spiritual/quote-of-day")
        assert r.status_code == 200
        assert "text" in r.json()

    def test_quotes(self):
        r = session.get(f"{API}/spiritual/quotes")
        assert r.status_code == 200
        assert len(r.json()) >= 5

    def test_deities(self):
        r = session.get(f"{API}/spiritual/deities")
        assert r.status_code == 200
        assert len(r.json()) >= 5

    def test_videos(self):
        r = session.get(f"{API}/spiritual/videos")
        assert r.status_code == 200
        assert len(r.json()) >= 3


# ---------- Cart ----------
def auth_headers():
    return {"Authorization": f"Bearer {state['token']}"}


class TestCart:
    def test_empty_cart(self):
        r = session.get(f"{API}/cart", headers=auth_headers())
        assert r.status_code == 200
        body = r.json()
        assert body["items"] == []
        assert body["subtotal"] == 0
        assert body["total"] == 0

    def test_add_to_cart(self):
        # add a low-priced product first
        pid = "prod-8"  # cotton wicks ₹49
        r = session.post(f"{API}/cart/add", json={"product_id": pid, "quantity": 2}, headers=auth_headers())
        assert r.status_code == 200
        r2 = session.get(f"{API}/cart", headers=auth_headers())
        items = r2.json()["items"]
        assert any(i["product_id"] == pid and i["quantity"] == 2 for i in items)
        # subtotal < 499 so shipping applies
        assert r2.json()["shipping"] == 49.0

    def test_add_increments_qty(self):
        pid = "prod-8"
        session.post(f"{API}/cart/add", json={"product_id": pid, "quantity": 1}, headers=auth_headers())
        r = session.get(f"{API}/cart", headers=auth_headers())
        item = next(i for i in r.json()["items"] if i["product_id"] == pid)
        assert item["quantity"] == 3

    def test_update_cart(self):
        pid = "prod-8"
        r = session.put(f"{API}/cart/{pid}", json={"quantity": 5}, headers=auth_headers())
        assert r.status_code == 200
        r2 = session.get(f"{API}/cart", headers=auth_headers())
        item = next(i for i in r2.json()["items"] if i["product_id"] == pid)
        assert item["quantity"] == 5

    def test_free_shipping_over_499(self):
        # add expensive product to push subtotal above 499
        session.post(f"{API}/cart/add", json={"product_id": "prod-3", "quantity": 1}, headers=auth_headers())  # ₹899
        r = session.get(f"{API}/cart", headers=auth_headers())
        assert r.json()["shipping"] == 0.0
        # cleanup expensive item
        session.delete(f"{API}/cart/prod-3", headers=auth_headers())

    def test_remove_from_cart(self):
        pid = "prod-8"
        r = session.delete(f"{API}/cart/{pid}", headers=auth_headers())
        assert r.status_code == 200
        r2 = session.get(f"{API}/cart", headers=auth_headers())
        assert not any(i["product_id"] == pid for i in r2.json()["items"])


# ---------- Wishlist ----------
class TestWishlist:
    def test_add_wishlist(self):
        r = session.post(f"{API}/wishlist/prod-4", headers=auth_headers())
        assert r.status_code == 200

    def test_get_wishlist(self):
        r = session.get(f"{API}/wishlist", headers=auth_headers())
        assert r.status_code == 200
        ids = [p["id"] for p in r.json()]
        assert "prod-4" in ids

    def test_remove_wishlist(self):
        r = session.delete(f"{API}/wishlist/prod-4", headers=auth_headers())
        assert r.status_code == 200
        r2 = session.get(f"{API}/wishlist", headers=auth_headers())
        assert not any(p["id"] == "prod-4" for p in r2.json())


# ---------- Addresses ----------
class TestAddresses:
    def test_create_address(self):
        body = {
            "full_name": "Test Devotee", "phone": "9999999999",
            "line1": "123 Temple Rd", "city": "Mumbai", "state": "MH",
            "pincode": "400001", "is_default": True
        }
        r = session.post(f"{API}/addresses", json=body, headers=auth_headers())
        assert r.status_code == 200, r.text
        state["address_id"] = r.json()["id"]

    def test_list_addresses(self):
        r = session.get(f"{API}/addresses", headers=auth_headers())
        assert r.status_code == 200
        ids = [a["id"] for a in r.json()]
        assert state["address_id"] in ids


# ---------- Checkout / Orders ----------
class TestCheckout:
    def test_checkout_empty_cart_fails(self):
        r = session.post(f"{API}/checkout", json={
            "address_id": state["address_id"], "payment_method": "cod"
        }, headers=auth_headers())
        assert r.status_code == 400

    def test_checkout_cod_with_coupon(self):
        # add items
        session.post(f"{API}/cart/add", json={"product_id": "prod-3", "quantity": 1}, headers=auth_headers())  # 899
        session.post(f"{API}/cart/add", json={"product_id": "prod-2", "quantity": 2}, headers=auth_headers())  # 149*2=298
        # subtotal = 1197, shipping = 0 (>499)
        r = session.post(f"{API}/checkout", json={
            "address_id": state["address_id"], "payment_method": "cod", "coupon_code": "DIVINE10"
        }, headers=auth_headers())
        assert r.status_code == 200, r.text
        order = r.json()
        assert order["subtotal"] == 1197.0
        assert order["shipping"] == 0.0
        assert order["discount"] == round(1197 * 0.10, 2)
        assert order["total"] == round(1197 - order["discount"], 2)
        assert order["payment_method"] == "cod"
        assert order["payment_status"] == "pending"
        assert order["status"] == "placed"
        assert order["coupon_code"] == "DIVINE10"
        state["order_id"] = order["id"]

    def test_cart_cleared_after_checkout(self):
        r = session.get(f"{API}/cart", headers=auth_headers())
        assert r.json()["items"] == []

    def test_checkout_upi_payment_paid_status(self):
        session.post(f"{API}/cart/add", json={"product_id": "prod-8", "quantity": 1}, headers=auth_headers())
        r = session.post(f"{API}/checkout", json={
            "address_id": state["address_id"], "payment_method": "upi"
        }, headers=auth_headers())
        assert r.status_code == 200
        order = r.json()
        assert order["payment_method"] == "upi"
        assert order["payment_status"] == "paid"
        # subtotal 49, shipping should apply
        assert order["shipping"] == 49.0

    def test_orders_list(self):
        r = session.get(f"{API}/orders", headers=auth_headers())
        assert r.status_code == 200
        assert len(r.json()) >= 2

    def test_order_detail(self):
        r = session.get(f"{API}/orders/{state['order_id']}", headers=auth_headers())
        assert r.status_code == 200
        assert r.json()["id"] == state["order_id"]

    def test_order_detail_not_found(self):
        r = session.get(f"{API}/orders/nope-xxx", headers=auth_headers())
        assert r.status_code == 404


# ---------- Cleanup ----------
def teardown_module(module):
    try:
        if "address_id" in state:
            session.delete(f"{API}/addresses/{state['address_id']}", headers=auth_headers())
    except Exception:
        pass
