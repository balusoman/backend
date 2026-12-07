import Admin from "../models/admin.js";
import jwt from "jsonwebtoken";
import speakeasy from "speakeasy";
import bcrypt from "bcryptjs";

const verifyOtp = async (req, res) => {
  try {
    const { otp, tempToken } = req.body;
    console.log("Received OTP verification request", otp, tempToken);

    if (!otp || !tempToken) {
      return res.status(400).json({ message: "OTP and token required" });
    }

    // 🔐 Verify temporary token
    let decoded;
    try {
      decoded = jwt.verify(tempToken, process.env.JWT_SECRET);
    } catch (err) {
      return res.status(401).json({ message: "OTP session expired" });
    }

    // 🔍 Fetch admin
    const admin = await Admin.findById(decoded.id);
    if (!admin || !admin.twoFactorEnabled) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    // 🔢 Verify OTP
    const isValid = speakeasy.totp.verify({
      secret: admin.twoFactorSecret,
      encoding: "base32",
      token: otp,
      window: 1, // allows small time drift
    });

    if (!isValid) {
      return res.status(401).json({ message: "Invalid OTP" });
    }

    // ✅ Issue final auth token
    const token = jwt.sign(
      { id: admin._id, role: admin.role },
      process.env.JWT_SECRET,
      { expiresIn: "1d" }
    );

    res.json({
      token,
      admin: {
        id: admin._id,
        email: admin.email,
        role: admin.role,
      },
    });
  } catch (error) {
    console.error("Verify OTP error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

const login = async (req, res) => {
  try {
    // ✅ THIS IS WHERE YOUR CODE GOES
    const { email, password } = req.body;

    const admin = await Admin.findOne({ email });

    if (!admin) {
      return res.status(401).json({ message: "Admin not found" });
    }

    if (!admin.isActive) {
      return res.status(403).json({ message: "Admin account disabled" });
    }

    const isMatch = await bcrypt.compare(password, admin.password);
    if (!isMatch) {
      return res.status(401).json({ message: "Invalid password" });
    }

    // 🔐 If 2FA enabled
    if (admin.twoFactorEnabled) {
      const tempToken = jwt.sign({ id: admin._id }, process.env.JWT_SECRET, {
        expiresIn: "5m",
      });

      return res.json({
        twoFactorRequired: true,
        tempToken,
      });
    }

    // ✅ Normal login
    const token = jwt.sign(
      { id: admin._id, role: admin.role },
      process.env.JWT_SECRET,
      { expiresIn: "1d" }
    );

    res.json({
      token,
      admin: {
        id: admin._id,
        email: admin.email,
        role: admin.role,
      },
    });
  } catch (err) {
    console.error("Login error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

export default {
  verifyOtp,
  login,
};
