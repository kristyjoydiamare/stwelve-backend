
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
require("dotenv").config();

const User = require("./models/User");

async function checkPassword() {
    try {
        await mongoose.connect(process.env.MONGO_URI);

        const user = await User.findOne({
            email: "customer@example.com"
        });

        if (!user) {
            console.log("USER NOT FOUND");
            return;
        }

        console.log("User found:", user.email);

        const password = "PUT_YOUR_REGISTERED_PASSWORD_HERE";

        const result = await bcrypt.compare(
            password,
            user.password
        );

        console.log("Password matches:", result);

    } catch (error) {
        console.log("Error:", error.message);
    } finally {
        await mongoose.disconnect();
    }
}

checkPassword();
