import express from "express";
import authControllers from "../controllers/auth-controllers.js";

const router = express.Router();

router.post("/verify-otp", authControllers.verifyOtp);
router.post("/login", authControllers.login);

export default router;
