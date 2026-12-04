const requireSuperAdmin = (req, res, next) => {
    if (!req.admin || req.admin.role !== "SUPER_ADMIN" || req.user?.role !== "SUPER_ADMIN") {
        return res.status(403).json({
            success: false,
            message: "Access denied. SUPER_ADMIN permissions required.",
        });
    }

    return next();
};

export default requireSuperAdmin;
