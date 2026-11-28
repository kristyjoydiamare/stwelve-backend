
# STWELVE COLLECTION AI DOCUMENTATION

## 1. Overview

The STWELVE COLLECTION system includes product recommendation and product description features.

These features help customers discover products and assist administrators in preparing product descriptions.

## 2. Product Recommendations

The recommendation feature retrieves available products based on customer preferences.

Supported filters include:

- Product category
- Product type
- Maximum price

The system prioritizes featured products and recently added products.

## 3. Product Description Generator

Administrators can generate basic product descriptions by providing:

- Product name
- Category
- Style

The system creates a description using the submitted information.

## 4. Backend Files

The AI functionality uses the following files:

| File | Purpose |
|---|---|
| controllers/aiController.js | Handles AI requests |
| services/aiService.js | Processes recommendations and descriptions |
| routes/aiRoutes.js | Defines AI API endpoints |

## 5. API Endpoints

### Get Recommendations

GET /api/ai/recommendations

Requires authentication.

### Generate Product Description

POST /api/ai/generate-description

Requires Admin authentication.

Example request:

{
  "productName": "Classic Oversized Shirt",
  "category": "Tops",
  "style": "Minimalist"
}

## 6. Current Implementation

The recommendation feature uses MongoDB product information and filtering.

The description generator uses a predefined text template.

The current implementation does not connect to an external AI provider or machine learning model.

## 7. Future Improvements

- Integrate an external AI service.
- Improve personalized product recommendations.
- Analyze customer shopping preferences.
- Generate more detailed product descriptions.
