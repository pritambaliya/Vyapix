import jwt from "jsonwebtoken";

const generateToken = (ownerId, tokenVersion = 0) => {
    return jwt.sign(
        {
            ownerId,
            tokenVersion,
        },
        process.env.JWT_SECRET,
        {
            expiresIn: "7d",
        }
    );
};

export default generateToken;