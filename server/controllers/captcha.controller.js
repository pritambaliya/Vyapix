import imageCaptchaService from "../utils/imageCaptcha.js";

export const createCaptchaController = (
    captchaService = imageCaptchaService
) => {
    const getLoginCaptcha = (req, res) => {
        try {
            const previousCaptchaId =
                typeof req.query?.previousCaptchaId === "string"
                    ? req.query.previousCaptchaId
                    : undefined;

            const challenge = captchaService.generateChallenge({
                previousCaptchaId,
            });

            res.setHeader(
                "Cache-Control",
                "no-store, no-cache, must-revalidate, private"
            );
            res.setHeader("Pragma", "no-cache");

            return res.status(200).json({
                success: true,
                data: challenge,
            });
        } catch (error) {
            console.error("Generate CAPTCHA Error:", error);
            return res.status(500).json({
                success: false,
                message: "Unable to generate CAPTCHA right now. Please retry.",
            });
        }
    };

    return { getLoginCaptcha };
};

export const { getLoginCaptcha } = createCaptchaController();
