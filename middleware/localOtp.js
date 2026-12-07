import Otp from "../models/otp.model.js";

class LocalOtpService {
  /**
   * Generate 6-digit OTP
   */
  generateOtp() {
    return Math.floor(100000 + Math.random() * 900000).toString();
  }

  /**
   * Send OTP (Development)
   */
  async sendOtp(phone) {
    // Delete previous OTP for this phone
    await Otp.deleteMany({ phone });

    const otp = this.generateOtp();

    const expiresAt = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes

    await Otp.create({
      phone,
      otp,
      expiresAt,
    });

    console.log("=================================");
    console.log("📱 OTP SENT");
    console.log("Phone :", phone);
    console.log("OTP   :", otp);
    console.log("Expires:", expiresAt);
    console.log("=================================");

    return true;
  }

  /**
   * Verify OTP
   */
  async verifyOtp(phone, enteredOtp) {
    const otpRecord = await Otp.findOne({
      phone,
      verified: false,
    });

    if (!otpRecord) {
      return {
        success: false,
        message: "OTP not found",
      };
    }

    if (otpRecord.expiresAt < new Date()) {
      return {
        success: false,
        message: "OTP expired",
      };
    }

    if (otpRecord.otp !== enteredOtp) {
      return {
        success: false,
        message: "Invalid OTP. Please try again.",
      };
    }

    otpRecord.verified = true;
    await otpRecord.save();

    return {
      success: true,
      message: "OTP verified",
    };
  }
}

export default new LocalOtpService();
