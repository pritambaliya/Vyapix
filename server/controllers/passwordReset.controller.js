import passwordResetService from "../utils/passwordReset.js";

export const createPasswordResetController = (
    service = passwordResetService
) => {
    const requestForgotPasswordOtp = async (req, res) => {
        try {
            const result = await service.requestOtp({
                email: req.body?.email,
            });

            if (!result.ok) {
                if (result.retryAfterSeconds) {
                    res.setHeader(
                        "Retry-After",
                        String(result.retryAfterSeconds)
                    );
                }
                return res.status(result.status).json({
                    success: false,
                    code: result.code,
                    message: result.message,
                    ...(result.retryAfterSeconds
                        ? { retryAfterSeconds: result.retryAfterSeconds }
                        : {}),
                });
            }

            return res.status(result.status).json({
                success: true,
                message: result.message,
                data: result.data,
            });
        } catch (error) {
            console.error("Forgot Password OTP Error:", error?.message || error);
            return res.status(500).json({
                success: false,
                message: "Unable to process password reset request.",
            });
        }
    };

    const verifyForgotPasswordOtp = async (req, res) => {
        try {
            const result = await service.verifyOtp({
                email: req.body?.email,
                otp: req.body?.otp,
            });

            if (!result.ok) {
                return res.status(result.status).json({
                    success: false,
                    code: result.code,
                    message: result.message,
                });
            }

            return res.status(result.status).json({
                success: true,
                message: result.message,
                data: result.data,
            });
        } catch (error) {
            console.error("Verify Reset OTP Error:", error?.message || error);
            return res.status(500).json({
                success: false,
                message: "Unable to verify OTP right now.",
            });
        }
    };

    const resetOwnerPassword = async (req, res) => {
        try {
            const result = await service.resetPassword({
                resetToken: req.body?.resetToken,
                newPassword: req.body?.newPassword,
                confirmPassword: req.body?.confirmPassword,
            });

            if (!result.ok) {
                return res.status(result.status).json({
                    success: false,
                    code: result.code,
                    message: result.message,
                });
            }

            res.clearCookie("token", {
                httpOnly: true,
                secure: process.env.NODE_ENV === "production",
                sameSite:
                    process.env.NODE_ENV === "production" ? "none" : "lax",
            });

            return res.status(result.status).json({
                success: true,
                message: result.message,
            });
        } catch (error) {
            console.error("Reset Password Error:", error?.message || error);
            return res.status(500).json({
                success: false,
                message: "Unable to reset password right now.",
            });
        }
    };

    return {
        requestForgotPasswordOtp,
        verifyForgotPasswordOtp,
        resetOwnerPassword,
    };
};

export const {
    requestForgotPasswordOtp,
    verifyForgotPasswordOtp,
    resetOwnerPassword,
} = createPasswordResetController();
