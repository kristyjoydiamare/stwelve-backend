
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
require("dotenv").config();

const User = require("./models/User");

async function resetAdminPassword() {
    try {
        await mongoose.connect(process.env.MONGO_URI);

        const newPassword = "StwelveAdmin123";
        const hashedPassword = await bcrypt.hash(newPassword, 10);

        const user = await User.findOneAndUpdate(
            { email: "stwelve_admin@admin" },
            {
                password: hashedPassword,
                role: "Admin"
            },
            { new: true }
        );

        if (!user) {
            console.log("Admin account not found.");
            return;
        }

        console.log("Admin password reset successfully!");
        console.log("Email:", user.email);
        console.log("Role:", user.role);
        console.log("Password:", newPassword);

    } catch (error) {
        console.log("Error:", error.message);
    } finally {
        await mongoose.disconnect();
    }
}

resetAdminPassword();
