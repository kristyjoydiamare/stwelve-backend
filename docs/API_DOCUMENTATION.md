# STWELVE COLLECTION API DOCUMENTATION

## 1. Project Overview

STWELVE COLLECTION is an online clothing store system that allows customers to browse products, manage their shopping carts, place orders, and view their order history.

Administrators can manage products, customers, orders, and other store operations.

## 2. Base URL

Local development:
http://localhost:5000/api
Production (Render):
https://stwelve-backend1.onrender.com/api
Frontend:
https://stwelvefrontend.onrender.com

## 3. Authentication

Protected endpoints require a JWT token.

Include the following HTTP header:

Authorization: Bearer YOUR_TOKEN

## 4. Authentication Endpoints

| Method | Endpoint | Description |
|---|---|---|
| POST | /auth/register | Register a customer |
| POST | /auth/login | Log in |
| GET | /auth/profile | Get customer profile |

## 5. Product Endpoints

| Method | Endpoint | Description |
|---|---|---|
| GET | /products | Get all products |
| GET | /products/:id | Get product details |
| POST | /products | Create a product (Admin) |
| PUT | /products/:id | Update a product (Admin) |
| DELETE | /products/:id | Delete a product (Admin) |

## 6. Cart Endpoints

| Method | Endpoint | Description |
|---|---|---|
| GET | /cart | Retrieve cart |
| POST | /cart | Add product to cart |
| PUT | /cart/:itemId | Update cart quantity |
| DELETE | /cart/:itemId | Remove cart item |
| DELETE | /cart | Clear cart |

## 7. Order Endpoints

| Method | Endpoint | Description |
|---|---|---|
| POST | /orders | Place an order |
| GET | /orders | Retrieve all orders (Admin) |
| GET | /orders/my-orders | Retrieve customer orders |
| PUT | /orders/:id/status | Update order status (Admin) |
| DELETE | /orders/:id | Delete cancelled order (Admin) |

## 8. Coupon Endpoints

| Method | Endpoint | Description |
|---|---|---|
| GET | /coupons | Get all coupons (Admin) |
| GET | /coupons/:id | Get coupon details (Admin) |
| POST | /coupons | Create coupon (Admin) |
| POST | /coupons/validate | Validate coupon |
| PUT | /coupons/:id | Update coupon (Admin) |
| DELETE | /coupons/:id | Delete coupon (Admin) |

## 9. AI Endpoints

| Method | Endpoint | Description |
|---|---|---|
| GET | /ai/recommendations | Get product recommendations |
| POST | /ai/generate-description | Generate product description (Admin) |

## 10. Order Request Example

POST /orders

Request body:

{
  "items": [
    {
      "product": "PRODUCT_ID",
      "variationId": "VARIATION_ID",
      "quantity": 2
    }
  ],
  "shippingAddress": {
    "fullName": "Customer Name",
    "phone": "09123456789",
    "address": "Sample Street",
    "city": "Iligan City",
    "postalCode": "9200"
  },
  "paymentMethod": "Cash on Delivery",
  "notes": ""
}

## 11. Successful Order Response

{
  "success": true,
  "message": "Your order has been placed successfully!",
  "order": {}
}

## 12. Error Response Example

{
  "success": false,
  "message": "Unable to place your order."
}

## 13. User Roles

### Admin
- Manage products
- View all orders
- Update order statuses
- Manage coupons
- Access administrative functions

### Customer
- Register and log in
- Browse products
- Manage shopping cart
- Place orders
- View personal orders
