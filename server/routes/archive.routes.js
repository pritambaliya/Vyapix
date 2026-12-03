import express from "express";

import authMiddleware from "../middleware/auth.middleware.js";

import {
    getArchivedItems,

    archiveCategory,
    archiveMainProduct,
    archiveBrandProduct,
    archiveProduct,
    archiveVariant,

    restoreCategory,
    restoreMainProduct,
    restoreBrandProduct,
    restoreProduct,
    restoreVariant,

    permanentDeleteCategory,
    permanentDeleteMainProduct,
    permanentDeleteBrandProduct,
    permanentDeleteProduct,
    permanentDeleteVariant,
} from "../controllers/archive.controller.js";

const router = express.Router();

router.get(
    "/",
    authMiddleware,
    getArchivedItems
);

router.patch(
    "/category/:id/archive",
    authMiddleware,
    archiveCategory
);

router.patch(
    "/main-product/:id/archive",
    authMiddleware,
    archiveMainProduct
);

router.patch(
    "/brand-product/:id/archive",
    authMiddleware,
    archiveBrandProduct
);

router.patch(
    "/product/:id/archive",
    authMiddleware,
    archiveProduct
);

router.patch(
    "/product/:productId/variant/:variantId/archive",
    authMiddleware,
    archiveVariant
);

router.patch(
    "/category/:id/restore",
    authMiddleware,
    restoreCategory
);

router.patch(
    "/main-product/:id/restore",
    authMiddleware,
    restoreMainProduct
);

router.patch(
    "/brand-product/:id/restore",
    authMiddleware,
    restoreBrandProduct
);

router.patch(
    "/product/:id/restore",
    authMiddleware,
    restoreProduct
);

router.patch(
    "/product/:productId/variant/:variantId/restore",
    authMiddleware,
    restoreVariant
);

router.delete(
    "/category/:id/permanent",
    authMiddleware,
    permanentDeleteCategory
);

router.delete(
    "/main-product/:id/permanent",
    authMiddleware,
    permanentDeleteMainProduct
);

router.delete(
    "/brand-product/:id/permanent",
    authMiddleware,
    permanentDeleteBrandProduct
);

router.delete(
    "/product/:id/permanent",
    authMiddleware,
    permanentDeleteProduct
);

router.delete(
    "/product/:productId/variant/:variantId/permanent",
    authMiddleware,
    permanentDeleteVariant
);

export default router;