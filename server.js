const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const cors = require('cors');
const path = require('path');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

const JWT_SECRET = 'arana-lodge-super-secret-key-123'; // In production, use environment variables

const app = express();
const port = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Connect to SQLite database
const db = new sqlite3.Database('./database.db', (err) => {
    if (err) {
        console.error('Error opening database', err.message);
    } else {
        console.log('Connected to the SQLite database.');
    }
});

// Middleware to authenticate JWT
const authenticateToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    
    if (!token) return res.status(401).json({ error: 'Access denied. No token provided.' });

    jwt.verify(token, JWT_SECRET, (err, user) => {
        if (err) return res.status(403).json({ error: 'Invalid token.' });
        req.user = user;
        next();
    });
};

// --- AUTHENTICATION ENDPOINTS ---

// Signup
app.post('/api/auth/signup', async (req, res) => {
    const { name, phone, password } = req.body;
    if (!name || !phone || !password) return res.status(400).json({ error: 'All fields are required.' });

    try {
        const hashedPassword = await bcrypt.hash(password, 10);
        db.run(`INSERT INTO users (name, phone, password_hash) VALUES (?, ?, ?)`, [name, phone, hashedPassword], function(err) {
            if (err) {
                if (err.message.includes('UNIQUE constraint failed')) {
                    return res.status(400).json({ error: 'Phone number already registered.' });
                }
                return res.status(500).json({ error: err.message });
            }
            res.json({ message: 'User registered successfully!', userId: this.lastID });
        });
    } catch (error) {
        res.status(500).json({ error: 'Server error' });
    }
});

// Login
app.post('/api/auth/login', (req, res) => {
    const { phone, password } = req.body;
    if (!phone || !password) return res.status(400).json({ error: 'Phone and password are required.' });

    db.get(`SELECT * FROM users WHERE phone = ?`, [phone], async (err, user) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!user) return res.status(400).json({ error: 'Invalid phone or password.' });

        const validPassword = await bcrypt.compare(password, user.password_hash);
        if (!validPassword) return res.status(400).json({ error: 'Invalid phone or password.' });

        const token = jwt.sign({ id: user.id, phone: user.phone, name: user.name }, JWT_SECRET, { expiresIn: '24h' });
        res.json({ message: 'Logged in successfully', token, user: { id: user.id, name: user.name, phone: user.phone } });
    });
});

// Forgot Password - Generate OTP
app.post('/api/auth/forgot-password', (req, res) => {
    const { phone } = req.body;
    if (!phone) return res.status(400).json({ error: 'Phone number is required.' });

    db.get(`SELECT * FROM users WHERE phone = ?`, [phone], (err, user) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!user) return res.status(404).json({ error: 'User not found.' });

        // Generate 4-digit OTP
        const otp = Math.floor(1000 + Math.random() * 9000).toString();
        const expiry = new Date(Date.now() + 10 * 60000).toISOString(); // 10 minutes from now

        db.run(`UPDATE users SET reset_otp = ?, reset_otp_expiry = ? WHERE id = ?`, [otp, expiry, user.id], (err) => {
            if (err) return res.status(500).json({ error: err.message });
            
            // SIMULATE SENDING OTP
            console.log(`\n========================================`);
            console.log(`[SIMULATED SMS] To: ${phone} | OTP: ${otp}`);
            console.log(`========================================\n`);

            res.json({ message: 'OTP sent successfully (Check server console).' });
        });
    });
});

// Reset Password - Verify OTP
app.post('/api/auth/reset-password', (req, res) => {
    const { phone, otp, newPassword } = req.body;
    if (!phone || !otp || !newPassword) return res.status(400).json({ error: 'All fields are required.' });

    db.get(`SELECT * FROM users WHERE phone = ?`, [phone], async (err, user) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!user) return res.status(404).json({ error: 'User not found.' });

        if (user.reset_otp !== otp) return res.status(400).json({ error: 'Invalid OTP.' });
        
        const now = new Date().toISOString();
        if (now > user.reset_otp_expiry) return res.status(400).json({ error: 'OTP has expired.' });

        try {
            const hashedPassword = await bcrypt.hash(newPassword, 10);
            db.run(`UPDATE users SET password_hash = ?, reset_otp = NULL, reset_otp_expiry = NULL WHERE id = ?`, [hashedPassword, user.id], (err) => {
                if (err) return res.status(500).json({ error: err.message });
                res.json({ message: 'Password reset successfully. You can now login.' });
            });
        } catch (error) {
            res.status(500).json({ error: 'Server error' });
        }
    });
});

// Get Profile
app.get('/api/profile', authenticateToken, (req, res) => {
    // Get user details
    db.get(`SELECT id, name, phone FROM users WHERE id = ?`, [req.user.id], (err, user) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!user) return res.status(404).json({ error: 'User not found.' });

        // Get user bookings
        const sql = `SELECT bookings.*, rooms.name as room_name, rooms.room_number, rooms.image_url 
                     FROM bookings 
                     JOIN rooms ON bookings.room_id = rooms.id
                     WHERE bookings.user_id = ?
                     ORDER BY bookings.id DESC`;
        db.all(sql, [req.user.id], (err, bookings) => {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ user, bookings });
        });
    });
});

// --- END AUTHENTICATION ENDPOINTS ---

// API endpoint to get all rooms
app.get('/api/rooms', (req, res) => {
    db.all('SELECT * FROM rooms', [], (err, rows) => {
        if (err) {
            res.status(500).json({ error: err.message });
            return;
        }
        res.json({ data: rows });
    });
});

// API endpoint to make a booking
app.post('/api/bookings', (req, res) => {
    const { room_id, customer_name, customer_phone, quantity, check_in_date, check_out_date, total_price } = req.body;
    
    // Server-side validation
    if (!room_id || !customer_name || !customer_phone || !quantity || !check_in_date || !check_out_date) {
        return res.status(400).json({ error: 'Missing required fields' });
    }

    // Check availability first
    db.get('SELECT available_quantity FROM rooms WHERE id = ?', [room_id], (err, room) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!room) return res.status(404).json({ error: 'Room not found' });
        if (room.available_quantity < quantity) {
            return res.status(400).json({ error: `Only ${room.available_quantity} rooms available.` });
        }

        // Optional user authentication
        let user_id = null;
        const authHeader = req.headers['authorization'];
        const token = authHeader && authHeader.split(' ')[1];
        if (token) {
            try {
                const user = jwt.verify(token, JWT_SECRET);
                user_id = user.id;
            } catch (e) {
                // Invalid token, ignore user_id
            }
        }

        const sql = `INSERT INTO bookings (user_id, room_id, customer_name, customer_phone, quantity, check_in_date, check_out_date, total_price) 
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`;
        const params = [user_id, room_id, customer_name, customer_phone, quantity, check_in_date, check_out_date, total_price];

        db.run(sql, params, function(err) {
            if (err) return res.status(500).json({ error: err.message });
            
            // Decrement room availability
            db.run('UPDATE rooms SET available_quantity = available_quantity - ? WHERE id = ?', [quantity, room_id], (updateErr) => {
                if (updateErr) console.error("Failed to update room availability", updateErr);
            });
            
            res.json({ message: 'Booking successful', booking_id: this.lastID });
        });
    });
});

// API endpoint to cancel a booking
app.delete('/api/bookings/:id', (req, res) => {
    const bookingId = req.params.id;
    const adminPwd = req.query.admin_pwd;

    let userId = null;
    const authHeader = req.headers['authorization'];
    if (authHeader) {
        const token = authHeader.split(' ')[1];
        try {
            const decoded = jwt.verify(token, 'supersecretkey');
            userId = decoded.id;
        } catch (e) {}
    }
    
    // Check if booking exists to get room_id and quantity
    db.get('SELECT user_id, room_id, quantity FROM bookings WHERE id = ?', [bookingId], (err, booking) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!booking) return res.status(404).json({ error: 'Booking not found' });

        // Security Check
        if (adminPwd !== 'admin123') {
            if (!userId || booking.user_id !== userId) {
                return res.status(403).json({ error: 'Unauthorized: You can only cancel your own bookings.' });
            }
        }

        // Delete booking
        db.run('DELETE FROM bookings WHERE id = ?', [bookingId], function(delErr) {
            if (delErr) return res.status(500).json({ error: delErr.message });

            // Restore room availability
            db.run('UPDATE rooms SET available_quantity = available_quantity + ? WHERE id = ?', [booking.quantity, booking.room_id], (updateErr) => {
                if (updateErr) console.error("Failed to restore room availability", updateErr);
            });

            res.json({ message: 'Booking cancelled successfully' });
        });
    });
});

// API endpoint to get all bookings (for admin)
app.get('/api/bookings', (req, res) => {
    const adminPwd = req.query.admin_pwd;
    if (adminPwd !== 'admin123') {
        return res.status(403).json({ error: 'Unauthorized: Admin access required.' });
    }

    const sql = `SELECT bookings.*, rooms.name as room_name, rooms.room_number 
                 FROM bookings 
                 JOIN rooms ON bookings.room_id = rooms.id
                 ORDER BY bookings.id DESC`;
    db.all(sql, [], (err, rows) => {
        if (err) {
            res.status(500).json({ error: err.message });
            return;
        }
        res.json({ data: rows });
    });
});

// API endpoint to reset room availability (admin feature)
app.post('/api/rooms/reset', (req, res) => {
    const adminPwd = req.query.admin_pwd;
    if (adminPwd !== 'admin123') {
        return res.status(403).json({ error: 'Unauthorized: Admin access required.' });
    }

    db.run('UPDATE rooms SET available_quantity = total_quantity', [], (err) => {
        if (err) {
            res.status(500).json({ error: err.message });
            return;
        }
        db.run('DELETE FROM bookings', [], (err2) => {
            if (err2) {
                res.status(500).json({ error: err2.message });
                return;
            }
            res.json({ message: 'All rooms reset and bookings cleared' });
        });
    });
});

app.listen(port, () => {
    console.log(`Server running at http://localhost:${port}`);
    console.log(`Make sure to run 'npm run init-db' first to seed the database!`);
});
