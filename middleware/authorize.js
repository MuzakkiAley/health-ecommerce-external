const authorizeRole = (...roles) => {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Akses ditolak. Role '${req.user?.role}' tidak diizinkan.`
      });
    }
    next();
  };
};

module.exports = { authorizeRole };