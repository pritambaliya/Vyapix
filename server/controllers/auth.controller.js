import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import validator from "validator";
import Owner from "../models/owner.model.js";
import Shop from "../models/shop.model.js";
import generateToken from "../utils/generateToken.js";
import uploadToCloudinary from "../utils/uploadToCloudinary.js";
import { sendOwnerWelcomeEmail } from "../utils/emailService.js";

export const registerOwner = async (req, res) => {
    let createdOwnerId = null;

    try {
        const rawBody = req.body || {};
        const name = typeof rawBody.name === "string" ? rawBody.name.trim() : "";
        const email =
            typeof rawBody.email === "string"
                ? rawBody.email.trim().toLowerCase()
                : "";
        const phone = typeof rawBody.phone === "string" ? rawBody.phone.trim() : "";
        const password = typeof rawBody.password === "string" ? rawBody.password : "";
        const shopName =
            typeof rawBody.shopName === "string" ? rawBody.shopName.trim() : "";
        const shopPhone =
            typeof rawBody.shopPhone === "string" ? rawBody.shopPhone.trim() : "";
        const address =
            typeof rawBody.address === "string" ? rawBody.address.trim() : "";
        const gstNumber =
            typeof rawBody.gstNumber === "string"
                ? rawBody.gstNumber.trim().toUpperCase()
                : "";

        const missingErrors = {};
        if (!name) missingErrors.name = "Full name is required";
        if (!email) missingErrors.email = "Email is required";
        if (!phone) missingErrors.phone = "Mobile number is required";
        if (!password) missingErrors.password = "Password is required";
        if (!shopName) missingErrors.shopName = "Store name is required";
        if (!shopPhone) missingErrors.shopPhone = "Store contact phone is required";
        if (!address) missingErrors.address = "Store address is required";

        if (Object.keys(missingErrors).length > 0) {
            return res.status(400).json({
                success: false,
                message: "Please provide all required fields",
                errors: missingErrors,
            });
        }

        if (!validator.isEmail(email)) {
            return res.status(400).json({
                success: false,
                message: "Please provide a valid email",
                errors: { email: "Please provide a valid email" },
            });
        }

        if (password.length < 6) {
            return res.status(400).json({
                success: false,
                message: "Password must be at least 6 characters",
                errors: { password: "Password must be at least 6 characters" },
            });
        }

        const existingOwner = await Owner.findOne({ email });

        if (existingOwner) {
            return res.status(409).json({
                success: false,
                message: "Owner with this email already exists",
                errors: { email: "Owner with this email already exists" },
            });
        }

        let logo = {
            url: null,
            publicId: null,
            source: "generated",
        };

        const logoFile = req.files?.logo?.[0];

        if (logoFile) {
            try {
                const result = await uploadToCloudinary(
                    logoFile.buffer,
                    "vyapix/logo"
                );

                logo = {
                    url: result.secure_url,
                    publicId: result.public_id,
                    source: "upload",
                };
            } catch (uploadError) {
                console.error(
                    "Register Owner Logo Upload Error:",
                    uploadError?.message || "Upload failed"
                );

                return res.status(400).json({
                    success: false,
                    message:
                        "Unable to upload store logo. Please try another image or continue without a logo.",
                    errors: {
                        logo: "Unable to upload store logo. Please try another image.",
                    },
                });
            }
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const owner = await Owner.create({
            name,
            email,
            phone,
            password: hashedPassword,
        });
        createdOwnerId = owner._id;

        const shop = await Shop.create({
            ownerId: owner._id,
            shopName,
            phone: shopPhone,
            address,
            gstNumber: gstNumber || undefined,
            logo,
        });
        createdOwnerId = null;

        try {
            const emailResult = await sendOwnerWelcomeEmail({
                ownerId: owner._id,
                ownerName: owner.name,
                email: owner.email,
                shopName: shop.shopName,
                req,
            });

            if (emailResult && !emailResult.ok && !emailResult.skipped) {
                console.warn("Registration welcome email could not be delivered:", {
                    code: emailResult.code || null,
                    status: emailResult.status || null,
                });
            }
        } catch (emailErr) {
            console.warn(
                "Registration welcome email error:",
                emailErr?.message || "Unknown error"
            );
        }

        return res.status(201).json({
            success: true,
            message: "Owner and shop created successfully",
            data: {
                owner: {
                    id: owner._id,
                    name: owner.name,
                    email: owner.email,
                    phone: owner.phone,
                },
                shop: {
                    id: shop._id,
                    shopName: shop.shopName,
                    phone: shop.phone,
                    address: shop.address,
                    gstNumber: shop.gstNumber,
                    logo: shop.logo,
                },
            },
        });
    } catch (error) {
        if (createdOwnerId && mongoose.connection.readyState === 1) {
            await Owner.findByIdAndDelete(createdOwnerId).catch(() => {});
        }

        if (error?.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "Owner with this email already exists",
                errors: { email: "Owner with this email already exists" },
            });
        }

        if (error?.name === "ValidationError" && error?.errors) {
            const fieldErrors = {};
            for (const [key, detail] of Object.entries(error.errors)) {
                if (detail?.message) {
                    fieldErrors[key] = detail.message;
                }
            }
            const firstMessage =
                Object.values(fieldErrors)[0] ||
                "Please provide valid registration details";

            return res.status(400).json({
                success: false,
                message: firstMessage,
                errors: fieldErrors,
            });
        }

        console.error("Register Owner Error:", error?.message || "Unknown error");

        return res.status(500).json({
            success: false,
            message: "Server error while creating account",
        });
    }
};

export const loginOwner = async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                success: false,
                message: "Email and password are required",
            });
        }

        const owner = await Owner.findOne({
            email: email.toLowerCase(),
        });

        if (!owner) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password",
            });
        }

        const isPasswordCorrect = await bcrypt.compare(
            password,
            owner.password
        );

        if (!isPasswordCorrect) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password",
            });
        }

        const token = generateToken(owner._id, owner.tokenVersion ?? 0);

        res.clearCookie("billingToken", {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: process.env.NODE_ENV === "production"
                ? "none"
                : "lax",
        });

        res.cookie("token", token, {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: process.env.NODE_ENV === "production"
                ? "none"
                : "lax",
            maxAge: 7 * 24 * 60 * 60 * 1000,
        });

        return res.status(200).json({
            success: true,
            message: "Owner login successful",
            data: {
                owner: {
                    id: owner._id,
                    name: owner.name,
                    email: owner.email,
                    phone: owner.phone,
                },
            },
        });

    } catch (error) {
        console.error("Owner Login Error:", error.stack);

        return res.status(500).json({
            success: false,
            message: "Server error while logging in",
        });
    }
};

export const getOwnerProfile = async (req, res) => {
    try {
        return res.status(200).json({
            success: true,
            data: {
                owner: req.owner,
            },
        });
    } catch (error) {
        console.error("Get Owner Profile Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Server error",
        });
    }
};

export const logout = async (req, res) => {
    try {
        res.clearCookie("token", {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite:
                process.env.NODE_ENV === "production"
                    ? "none"
                    : "lax",
        });

        res.clearCookie("billingToken", {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite:
                process.env.NODE_ENV === "production"
                    ? "none"
                    : "lax",
        });

        return res.status(200).json({
            success: true,
            message: "Logged out successfully",
        });
    } catch (error) {
        console.error("Logout Error:", error);

        return res.status(500).json({
            success: false,
            message: "Server error while logging out",
        });
    }
};