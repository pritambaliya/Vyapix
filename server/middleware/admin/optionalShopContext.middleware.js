import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import Owner from "../../models/owner.model.js";
import Shop from "../../models/shop.model.js";
import BillingAccount from "../../models/billingAccount.model.js";

const optionalShopContextMiddleware = async (req, res, next) => {
    req.shopContext = null;
    try {
        const ownerToken = req.cookies?.token;
        if (ownerToken && process.env.JWT_SECRET) {
            try {
                const decoded = jwt.verify(ownerToken, process.env.JWT_SECRET);
                if (decoded?.ownerId) {
                    const owner = await Owner.findById(decoded.ownerId).select("tokenVersion").lean();
                    if (owner && (decoded.tokenVersion ?? 0) === (owner.tokenVersion ?? 0)) {
                        const shop = await Shop.findOne({ ownerId: owner._id })
                            .select("_id shopName adsEnabled")
                            .lean();
                        if (shop) {
                            req.shopContext = shop;
                            return next();
                        }
                    }
                }
            } catch {
            }
        }

        const billingToken = req.cookies?.billingToken;
        if (billingToken && process.env.BILLING_JWT_SECRET) {
            try {
                const decoded = jwt.verify(billingToken, process.env.BILLING_JWT_SECRET);
                if (decoded?.billingAccountId) {
                    const account = await BillingAccount.findById(decoded.billingAccountId)
                        .select("shopId status")
                        .lean();
                    if (account && account.status === "active" && account.shopId) {
                        const shop = await Shop.findById(account.shopId)
                            .select("_id shopName adsEnabled")
                            .lean();
                        if (shop) {
                            req.shopContext = shop;
                            return next();
                        }
                    }
                }
            } catch {
            }
        }

        const explicitShopId = typeof req.query?.shopId === "string" ? req.query.shopId.trim() : "";
        if (explicitShopId && mongoose.Types.ObjectId.isValid(explicitShopId)) {
            const shop = await Shop.findById(explicitShopId)
                .select("_id shopName adsEnabled")
                .lean();
            if (shop) {
                req.shopContext = shop;
            }
        }
    } catch {
    }

    return next();
};

export default optionalShopContextMiddleware;
