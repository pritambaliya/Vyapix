import jwt from "jsonwebtoken";
import Owner from "../models/owner.model.js";
import Shop from "../models/shop.model.js";
import BillingAccount from "../models/billingAccount.model.js";

const flexAuthMiddleware = async (req, res, next) => {
    try {
        const ownerToken = req.cookies.token;
        const billingToken = req.cookies.billingToken;

        if (ownerToken) {
            try {
                const decoded = jwt.verify(ownerToken, process.env.JWT_SECRET);

                const owner = await Owner.findById(decoded.ownerId).select(
                    "-password"
                );

                if (
                    owner &&
                    (decoded.tokenVersion ?? 0) === (owner.tokenVersion ?? 0)
                ) {
                    const shop = await Shop.findOne({ ownerId: owner._id });
                    if (shop) {
                        req.owner = owner;
                        req.shop = shop;
                        req.user = { id: owner._id, role: "owner" };
                        return next();
                    }
                }
            } catch (_) {
            }
        }

        if (billingToken) {
            try {
                const decoded = jwt.verify(
                    billingToken,
                    process.env.BILLING_JWT_SECRET
                );

                const account = await BillingAccount.findById(
                    decoded.billingAccountId
                ).select("-passwordHash");

                if (account && account.status === "active") {
                    req.billingAccount = account;
                    req.user = { id: account._id, role: "cashier" };
                    return next();
                }
            } catch (_) {
            }
        }

        return res.status(401).json({
            success: false,
            message: "Authentication required",
        });
    } catch (error) {
        console.error("Flex Auth Middleware Error:", error.message);

        return res.status(401).json({
            success: false,
            message: "Authentication error",
        });
    }
};

export default flexAuthMiddleware;

