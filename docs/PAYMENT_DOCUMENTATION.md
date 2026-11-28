
# STWELVE COLLECTION PAYMENT DOCUMENTATION

## 1. Overview

The STWELVE COLLECTION system supports three payment methods:

- Cash on Delivery (COD)
- Maya
- Bank Transfer

Payment information is recorded in the database using the Payment model.

## 2. Supported Payment Methods

### Cash on Delivery
Customers pay for their orders when the products are delivered.

### Maya
Customers select Maya as their preferred payment method. Payment remains Pending until it is verified.

### Bank Transfer
Customers select Bank Transfer as their payment method. Payment remains Pending until confirmation.

## 3. Payment Status

| Status | Description |
|---|---|
| Pending | Payment has not been confirmed |
| Paid | Payment has been confirmed |
| Failed | Payment was unsuccessful |
| Refunded | Payment has been refunded |

## 4. Payment Database Information

The Payment model stores:

- Order reference
- Customer reference
- Payment method
- Payment amount
- Transaction reference
- Payment status
- Payment date
- Additional notes

## 5. Payment Service

The payment service supports:

- Creating payment records
- Retrieving payments by order
- Retrieving all payment records
- Updating payment status
- Deleting payment records

## 6. Security

- Protected routes require authentication.
- Administrative payment operations should require Admin authorization.
- Payment information must be validated before updating records.
- Transaction references should be checked before confirming payments.

## 7. Important Integration Note

The current implementation records payment information but does not directly connect to GCash or a bank payment gateway.

Actual online payment processing requires a supported payment provider and its API credentials.
