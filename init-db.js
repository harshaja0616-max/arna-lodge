const sqlite3 = require('sqlite3').verbose();

// Step 1: Connect to database (this creates the file if it doesn't exist)
const db = new sqlite3.Database('./database.db', (err) => {
    if (err) {
        console.error('Error opening database', err.message);
    } else {
        console.log('Connected to the SQLite database.');
        createTables();
    }
});

function createTables() {
    db.serialize(() => {
        // Drop existing tables for a clean slate
        db.run('DROP TABLE IF EXISTS bookings');
        db.run('DROP TABLE IF EXISTS rooms');
        db.run('DROP TABLE IF EXISTS users');

        // Create Users Table
        db.run(`CREATE TABLE users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            phone TEXT UNIQUE NOT NULL,
            password_hash TEXT NOT NULL,
            reset_otp TEXT,
            reset_otp_expiry DATETIME
        )`, (err) => {
            if (err) {
                console.error("Error creating users table", err);
            } else {
                console.log("Users table created.");
            }
        });

        // Create Rooms Table
        db.run(`CREATE TABLE rooms (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            room_number TEXT UNIQUE NOT NULL,
            type TEXT NOT NULL,
            price_per_night REAL NOT NULL,
            description TEXT,
            image_url TEXT,
            total_quantity INTEGER DEFAULT 1,
            available_quantity INTEGER DEFAULT 1
        )`, (err) => {
            if (err) {
                console.error("Error creating rooms table", err);
            } else {
                console.log("Rooms table created.");
                seedRooms();
            }
        });

        // Create Bookings Table
        db.run(`CREATE TABLE bookings (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER,
            room_id INTEGER,
            customer_name TEXT NOT NULL,
            customer_phone TEXT NOT NULL,
            quantity INTEGER DEFAULT 1,
            check_in_date TEXT NOT NULL,
            check_out_date TEXT NOT NULL,
            total_price REAL NOT NULL,
            booking_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (room_id) REFERENCES rooms (id),
            FOREIGN KEY (user_id) REFERENCES users (id)
        )`, (err) => {
            if (err) {
                console.error("Error creating bookings table", err);
            } else {
                console.log("Bookings table created.");
            }
        });
    });
}

function seedRooms() {
    const sql = `INSERT INTO rooms (name, room_number, type, price_per_night, description, image_url, total_quantity, available_quantity) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`;
    
    // Exact room quantities as requested
    const rooms = [
        ['Double Coat AC', 'AC-DOUBLE', 'standard', 1800.00, 'Comfortable AC room with a double cot, perfect for a relaxing and cool stay.', '/images/hj.jpg', 3, 3],
        ['Triple Coat AC', 'AC-TRIPLE', 'standard', 2600.00, 'Spacious AC room with three cots, perfect for groups.', '/images/h.jpg', 2, 2],
        ['Double Coat Non AC', 'NONAC-DOUBLE', 'standard', 1000.00, 'A comfortable non-AC room with a double cot, perfect for a relaxing stay.', '/images/a.jpg', 4, 4],
        ['Triple Coat Non AC', 'NONAC-TRIPLE', 'standard', 2200.00, 'Perfect for friends traveling together. Three cots with essential amenities and a cozy atmosphere.', '/images/j.png', 2, 2]
    ];

    let inserted = 0;
    rooms.forEach((room) => {
        db.run(sql, room, (err) => {
            if (err) {
                console.error("Error inserting room", room[0], err);
            } else {
                inserted++;
                if (inserted === rooms.length) {
                    console.log("Successfully seeded rooms database.");
                    db.close((err) => {
                        if(err) console.error(err.message);
                        else console.log("Database connection closed.");
                    });
                }
            }
        });
    });
}
