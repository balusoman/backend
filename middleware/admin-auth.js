import jwt from "jsonwebtoken";

const adminAuth =
  (roles = []) =>
  (req, res, next) => {
    const authHeader = req.headers.authorization;
    if (!authHeader) {
      return res.sendStatus(401);
    }

    const token = authHeader.split(" ")[1];
    if (!token) {
      return res.sendStatus(401);
    }

    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);

      if (roles.length && !roles.includes(decoded.role)) {
        return res.sendStatus(403);
      }

      req.admin = decoded;
      next();
    } catch (error) {
      return res.sendStatus(403);
    }
  };

export default adminAuth;
