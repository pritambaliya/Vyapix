# Vyapix – Smart Billing & Inventory Management System

**Simplify Retail. Manage Smarter. Grow Faster.**

Vyapix is a modern, web-based billing and inventory management platform designed for retail businesses. It helps shop owners streamline daily operations, manage product catalogues, track inventory, and handle billing through a centralized platform.

Built with the MERN stack, Vyapix focuses on simplifying retail management with an intuitive interface, role-based access, and scalable architecture.

**Live Demo:** https://vyapix-app.onrender.com/

---

## Key Features

### Smart Dashboard
- Centralized shop management.
- Organized application navigation.
- Dedicated owner and cashier workflows.

### Billing Management
- Retail-focused billing interface.
- Product-based billing workflow.
- GST-ready product pricing.
- Barcode scanning support.

### Inventory Management
- Real-time inventory tracking.
- Low-stock monitoring.
- Product stock management.
- Variant-level inventory management.
- Product archiving.

### Product Catalogue
- Category-based product organization.
- Main product and brand management.
- Loose and variant-based product support.
- Product image management.
- SKU and barcode support.
- Global and shop-specific product catalogues.

### Product Variant Management
- Multiple variants under a single product.
- Individual variant pricing and stock.
- Quantity and unit configuration.
- Variant-specific GST management.

### Role-Based Access
- Separate Owner and Cashier workflows.
- Shop-oriented data management.
- Access control for business operations.

### Modern User Experience
- Clean and responsive interface.
- Dark mode.
- Intuitive navigation.
- AI assistant integration.

---

## Technology Stack

| Category | Technologies |
|---|---|
| Frontend | React.js |
| Backend | Node.js, Express.js |
| Database | MongoDB, MongoDB Atlas |
| ODM | Mongoose |
| Styling | CSS, Tailwind CSS |
| Image Storage | Cloudinary |
| API Testing | Postman |
| Deployment | Render |
| Version Control | Git, GitHub |

---

## Application Architecture

Vyapix follows a client-server architecture.

```text
                 ┌──────────────────────┐
                 │      Frontend        │
                 │       React.js       │
                 └──────────┬───────────┘
                            │
                       REST APIs
                            │
                 ┌──────────▼───────────┐
                 │       Backend        │
                 │   Node.js + Express  │
                 └──────────┬───────────┘
                            │
                ┌───────────┴───────────┐
                │                       │
       ┌────────▼────────┐    ┌─────────▼────────┐
       │    MongoDB      │    │    Cloudinary    │
       │   Database      │    │  Image Storage   │
       └─────────────────┘    └──────────────────┘
```

---

## Product Catalogue Structure

Vyapix organizes retail products using a hierarchical catalogue structure.

```text
Category
   │
   └── Main Product
          │
          └── Brand / Product
                  │
                  └── Product Variants
```

### Product Selling Types

**1. LOOSE**

Products managed directly through product-level pricing and inventory.

**2. VARIANT**

Products with multiple variations, each having independent:

- Variant name
- Quantity and unit
- Purchase price
- Selling price
- GST percentage
- Stock quantity
- SKU and barcode

For variant-based products, parent stock is calculated from the total stock of its variants.

### Supported GST Rates

`0%` · `5%` · `12%` · `18%` · `28%`

### Supported Units

`PCS` · `BOX` · `PACK` · `UNIT` · `KG` · `GM` · `LTR` · `ML`


---

## Security Considerations

- Authentication and authorization.
- Role-based access management.
- Shop-level data isolation.
- Secure environment variable configuration.
- Backend-side request validation.
- Restricted administrative operations.

---

## Project Goals

Vyapix aims to simplify retail business management by bringing essential shop operations into one platform.

The primary goals are:

- Reduce manual inventory management.
- Simplify retail billing operations.
- Improve product organization.
- Provide better stock visibility.
- Make shop management more efficient.

---

## Future Enhancements

- Advanced sales analytics and reporting.
- Supplier and purchase management.
- Enhanced invoice customization.
- Business performance insights.
- Additional automation features.

---

## Developer

**Prit Ambaliya**

BE Information Technology Engineer

📌 **GitHub:** https://github.com/pritambaliya

🔗 **LinkedIn:** https://linkedin.com/in/prit-ambaliya-2544a031b

---

## Support

If you find Vyapix interesting, consider giving the repository a ⭐ on GitHub.

Your support and feedback are always appreciated!

---

<p align="center">
  <b>Vyapix – Smarter Retail Management.</b>
  <br>
  Built with ❤️ using the MERN Stack.
</p>
