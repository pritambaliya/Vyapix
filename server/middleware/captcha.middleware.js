import imageCaptchaService from "../utils/imageCaptcha.js";

export const createImageCaptchaMiddleware = (
    captchaService = imageCaptchaService
) => {
    return (req, res, next) => {
        const captchaId = req.body?.captchaId;
        const captchaInput =
            req.body?.captchaInput ??
            req.body?.captchaText ??
            req.body?.captcha;

        const result = captchaService.verifyChallenge({
            captchaId,
            captchaInput,
        });

        if (!result.ok) {
            return res.status(result.status).json({
                success: false,
                code: result.code,
                message: result.message,
            });
        }

        return next();
    };
};

const verifyImageCaptchaMiddleware = createImageCaptchaMiddleware();

export default verifyImageCaptchaMiddleware;
