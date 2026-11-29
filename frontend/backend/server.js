import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import mysql from 'mysql2';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';

dotenv.config();
if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET is missing from the .env file.');
}

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

// MySQL Database Connection Pool
const db = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'bloodsearch_db',
    port: Number(process.env.DB_PORT || 3306),
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

// Check MySQL Connection Pool
db.getConnection((err, connection) => {
    if (err) {
        console.error('MySQL connection failed:', err.message);
        return;
    }

    console.log('MySQL connected successfully!');

    connection.release();
});
// Verify JWT and identify the logged-in user
function authenticateToken(req, res, next) {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({
            message: 'Please log in to continue.'
        });
    }

    const token = authHeader.split(' ')[1];

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        req.userId = decoded.userId;
        next();
    } catch (error) {
        return res.status(401).json({
            message: 'Your session is invalid or expired. Please log in again.'
        });
    }
}
// Admin authorization middleware
function requireAdmin(req, res, next) {
    const sql = 'SELECT role FROM users WHERE id = ?';

    db.query(sql, [req.userId], (err, results) => {
        if (err) {
            console.error('Admin authorization error:', err.message);
            return res.status(500).json({
                message: 'Unable to verify administrator access.'
            });
        }

        if (results.length === 0 || results[0].role !== 'admin') {
            return res.status(403).json({
                message: 'Access denied. Admin permission required.'
            });
        }

        next();
    });
}
// Login API
app.post('/api/login', (req, res) => {
    const { email, password } = req.body;

    if (!email || !password) {
        return res.status(400).json({
            message: 'Please enter your email and password.'
        });
    }

    const sql = `
    SELECT id, full_name, email, password_hash, blood_group, role
    FROM users
    WHERE email = ?
  `;

    db.query(sql, [email.trim().toLowerCase()], async (err, results) => {
        if (err) {
            console.error('Login database error:', err.message);
            return res.status(500).json({
                message: 'Something went wrong. Please try again.'
            });
        }

        if (results.length === 0) {
            return res.status(401).json({
                message: 'Invalid email or password.'
            });
        }

        try {
            const user = results[0];

            const isPasswordCorrect = await bcrypt.compare(
                password,
                user.password_hash
            );

            if (!isPasswordCorrect) {
                return res.status(401).json({
                    message: 'Invalid email or password.'
                });
            }

            const token = jwt.sign(
                { userId: user.id },
                process.env.JWT_SECRET,
                { expiresIn: '1d' }
            );

            return res.status(200).json({
                message: 'Login successful!',
                token,
                user: {
                    id: user.id,
                    fullName: user.full_name,
                    email: user.email,
                    bloodGroup: user.blood_group,
                    role: user.role
                }
            });

        } catch (error) {
            console.error('Login error:', error.message);
            return res.status(500).json({
                message: 'An internal server error occurred.'
            });
        }
    });
});
// Admin Login API
app.post('/api/admin/login', (req, res) => {
    const { email, password } = req.body;

    if (!email || !password) {
        return res.status(400).json({
            message: 'Please enter your email and password.'
        });
    }

    const sql = `
        SELECT id, full_name, email, password_hash, role
        FROM users
        WHERE email = ?
    `;

    db.query(sql, [email.trim().toLowerCase()], async (err, results) => {
        if (err) {
            console.error('Admin login error:', err.message);
            return res.status(500).json({
                message: 'Something went wrong. Please try again.'
            });
        }

        if (results.length === 0) {
            return res.status(401).json({
                message: 'Invalid email or password.'
            });
        }

        try {
            const user = results[0];

            const passwordCorrect = await bcrypt.compare(
                password,
                user.password_hash
            );

            if (!passwordCorrect) {
                return res.status(401).json({
                    message: 'Invalid email or password.'
                });
            }

            if (user.role !== 'admin') {
                return res.status(403).json({
                    message: 'Admin access only.'
                });
            }

            const token = jwt.sign(
                { userId: user.id },
                process.env.JWT_SECRET,
                { expiresIn: '1d' }
            );

            return res.status(200).json({
                message: 'Admin login successful!',
                token,
                user: {
                    id: user.id,
                    fullName: user.full_name,
                    email: user.email,
                    role: user.role
                }
            });
        } catch (error) {
            console.error('Admin login error:', error.message);
            return res.status(500).json({
                message: 'An internal server error occurred.'
            });
        }
    });
});

app.get(
    '/api/admin/dashboard',
    authenticateToken,
    requireAdmin,
    (req, res) => {
        const sql = `
            SELECT
                (SELECT COUNT(*) FROM users) AS totalUsers,

                (SELECT COUNT(*)
                 FROM users
                 WHERE role = 'admin') AS totalAdmins,

                (SELECT COUNT(*)
                 FROM donors d
                 INNER JOIN users u ON u.id = d.user_id
                 WHERE u.role = 'donor') AS totalDonors,

                (SELECT COUNT(*)
                 FROM donors d
                 INNER JOIN users u ON u.id = d.user_id
                 WHERE u.role = 'donor'
                 AND d.available_to_donate = 1
                 AND (
                     d.last_donation_date IS NULL
                     OR d.last_donation_date <= DATE_SUB(CURDATE(), INTERVAL 3 MONTH)
                 )) AS availableDonors
        `;

        db.query(sql, (err, results) => {
            if (err) {
                console.error('Dashboard error:', err.message);

                return res.status(500).json({
                    message: 'Unable to load dashboard statistics.'
                });
            }

            return res.json({
                message: 'Admin dashboard data loaded successfully.',
                statistics: results[0]
            });
        });
    }
);

// Test Route
app.get('/', (req, res) => {
    res.json({
        message: 'BloodSearch Backend is running successfully!'
    });
});

// Test Database Connection
app.get('/api/test-db', (req, res) => {
    db.query('SELECT 1 AS result', (err, results) => {
        if (err) {
            return res.status(500).json({
                message: 'Database query failed'
            });
        }

        res.json({
            message: 'Database connection is working!',
            result: results[0].result
        });
    });
});

app.get('/api/profile', authenticateToken, (req, res) => {
    const sql = `
        SELECT
            u.id,
            u.full_name,
            u.email,
            u.phone,
            u.role,

            d.blood_group,
            DATE_FORMAT(d.date_of_birth, '%Y-%m-%d') AS date_of_birth,
            d.gender,
            d.address,
            d.weight,
            DATE_FORMAT(d.last_donation_date, '%Y-%m-%d') AS last_donation_date,
            d.available_to_donate,
            d.is_verified,
            d.latitude,
            d.longitude

        FROM users u
        LEFT JOIN donors d ON d.user_id = u.id
        WHERE u.id = ?
        LIMIT 1
    `;

    db.query(sql, [req.userId], (err, results) => {
        if (err) {
            console.error('Profile fetch error:', err.message);

            return res.status(500).json({
                message: 'Could not load your profile.'
            });
        }

        if (results.length === 0) {
            return res.status(404).json({
                message: 'User profile not found.'
            });
        }

        const user = results[0];

        return res.status(200).json({
            user: {
                id: user.id,
                fullName: user.full_name,
                email: user.email,
                phone: user.phone,
                role: user.role,

                isDonor: user.blood_group !== null,

                donor: user.blood_group !== null ? {
                    bloodGroup: user.blood_group,
                    dateOfBirth: user.date_of_birth,
                    gender: user.gender,
                    address: user.address,
                    weight: user.weight,
                    lastDonationDate: user.last_donation_date,
                    availableToDonate: Boolean(user.available_to_donate),
                    isVerified: Boolean(user.is_verified),
                    latitude: user.latitude,
                    longitude: user.longitude
                } : null
            }
        });
    });
});
// Update donor information from own profile
app.put('/api/profile/donor', authenticateToken, (req, res) => {
    const {
        bloodGroup,
        dateOfBirth,
        gender,
        address,
        weight,
        lastDonationDate,
        availableToDonate,
        latitude,
        longitude
    } = req.body;

    if (!bloodGroup || !dateOfBirth || !gender || !address) {
        return res.status(400).json({
            message: 'Please provide all required donor information.'
        });
    }

    const sql = `
        UPDATE donors
        SET
            blood_group = ?,
            date_of_birth = ?,
            gender = ?,
            address = ?,
            weight = ?,
            last_donation_date = ?,
            available_to_donate = ?,
            latitude = ?,
            longitude = ?
        WHERE user_id = ?
    `;

    const values = [
        bloodGroup,
        dateOfBirth,
        gender,
        address,
        weight || null,
        lastDonationDate || null,
        availableToDonate ? 1 : 0,
        latitude || null,
        longitude || null,
        req.userId
    ];

    db.query(sql, values, (err, result) => {
        if (err) {
            console.error('Donor update error:', err.message);

            return res.status(500).json({
                message: 'Could not update donor information.'
            });
        }

        if (result.affectedRows === 0) {
            return res.status(404).json({
                message: 'Donor profile not found.'
            });
        }

        return res.status(200).json({
            message: 'Donor information updated successfully.'
        });
    });
});
// Get Notifications for Logged-in User
app.get('/api/notifications', authenticateToken, (req, res) => {
    const sql = `
        SELECT
            id,
            title,
            message,
            type,
            blood_request_id,
            is_read,
            created_at
        FROM notifications
        WHERE user_id = ?
        ORDER BY created_at DESC
    `;

    db.query(sql, [req.userId], (err, results) => {
        if (err) {
            console.error('Notification fetch error:', err.message);

            return res.status(500).json({
                message: 'Could not load notifications.'
            });
        }

        return res.status(200).json({
            notifications: results
        });
    });
});

// Mark Notification as Read
app.patch(
    '/api/notifications/:notificationId/read',
    authenticateToken,
    (req, res) => {
        const { notificationId } = req.params;

        const sql = `
            UPDATE notifications
            SET is_read = 1
            WHERE id = ? AND user_id = ?
        `;

        db.query(
            sql,
            [notificationId, req.userId],
            (err, result) => {
                if (err) {
                    console.error('Notification update error:', err.message);

                    return res.status(500).json({
                        message: 'Could not update notification.'
                    });
                }

                if (result.affectedRows === 0) {
                    return res.status(404).json({
                        message: 'Notification not found.'
                    });
                }

                return res.status(200).json({
                    message: 'Notification marked as read.'
                });
            }
        );
    }
);

// Create Notification
app.post(
    '/api/notifications',
    authenticateToken,
    (req, res) => {
        const { title, message, type } = req.body;

        const allowedTypes = [
            'blood_request',
            'registration',
            'eligibility'
        ];

        if (
            !title?.trim() ||
            !message?.trim() ||
            !allowedTypes.includes(type)
        ) {
            return res.status(400).json({
                message: 'Invalid notification information.'
            });
        }

        const sql = `
            INSERT INTO notifications
            (user_id, title, message, type)
            VALUES (?, ?, ?, ?)
        `;

        db.query(
            sql,
            [req.userId, title.trim(), message.trim(), type],
            (err, result) => {
                if (err) {
                    console.error('Notification creation error:', err.message);

                    return res.status(500).json({
                        message: 'Could not create notification.'
                    });
                }

                return res.status(201).json({
                    message: 'Notification created successfully.',
                    notificationId: result.insertId
                });
            }
        );
    }
);


// Update the logged-in user's basic profile
app.put('/api/profile', authenticateToken, (req, res) => {
    const { fullName, email, phone } = req.body;

    if (
        typeof fullName !== 'string' || !fullName.trim() ||
        typeof email !== 'string' || !email.trim() ||
        typeof phone !== 'string' || !phone.trim()
    ) {
        return res.status(400).json({
            message: 'Please fill in all required fields.'
        });
    }

    const normalizedName = fullName.trim();
    const normalizedEmail = email.trim().toLowerCase();
    const normalizedPhone = phone.trim();

    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailPattern.test(normalizedEmail)) {
        return res.status(400).json({
            message: 'Please enter a valid email address.'
        });
    }

    const checkSql = `
        SELECT email, phone
        FROM users
        WHERE (email = ? OR phone = ?)
        AND id != ?
        LIMIT 1
    `;

    db.query(
        checkSql,
        [normalizedEmail, normalizedPhone, req.userId],
        (checkErr, results) => {
            if (checkErr) {
                console.error('Profile duplicate check error:', checkErr.message);
                return res.status(500).json({
                    message: 'Could not verify your email and phone number.'
                });
            }

            if (results.length > 0) {
                const existingUser = results[0];

                if (existingUser.email.toLowerCase() === normalizedEmail) {
                    return res.status(409).json({
                        message: 'This email is already used by another account.'
                    });
                }

                if (existingUser.phone === normalizedPhone) {
                    return res.status(409).json({
                        message: 'This phone number is already used by another account.'
                    });
                }
            }

            const updateSql = `
                UPDATE users
                SET full_name = ?, email = ?, phone = ?
                WHERE id = ?
            `;

            db.query(
                updateSql,
                [normalizedName, normalizedEmail, normalizedPhone, req.userId],
                (updateErr, result) => {
                    if (updateErr) {
                        console.error('Profile update error:', updateErr.message);
                        return res.status(500).json({
                            message: 'Profile update failed. Please try again.'
                        });
                    }

                    if (result.affectedRows === 0) {
                        return res.status(404).json({
                            message: 'User profile not found.'
                        });
                    }

                    return res.status(200).json({
                        message: 'Profile updated successfully!',
                        user: {
                            id: req.userId,
                            fullName: normalizedName,
                            email: normalizedEmail,
                            phone: normalizedPhone
                        }
                    });
                }
            );
        }
    );
});


// Register a New User


app.post('/api/register', async (req, res) => {
    const {
        fullName,
        email,
        phone,
        password
    } = req.body;

    // Validate required fields
    if (
        !fullName?.trim() ||
        !email?.trim() ||
        !phone?.trim() ||
        !password
    ) {
        return res.status(400).json({
            message: 'Please provide your name, email, phone and password.'
        });
    }

    // Validate password
    if (typeof password !== 'string' || password.length < 8) {
        return res.status(400).json({
            message: 'Password must contain at least 8 characters.'
        });
    }

    // Normalize information
    const normalizedName = fullName.trim();
    const normalizedEmail = email.trim().toLowerCase();
    const normalizedPhone = phone.trim();

    try {
        // Check duplicate email or phone
        const checkSql = `
            SELECT email, phone
            FROM users
            WHERE email = ? OR phone = ?
            LIMIT 1
        `;

        db.query(
            checkSql,
            [normalizedEmail, normalizedPhone],
            async (checkErr, results) => {

                if (checkErr) {
                    console.error('Registration check error:', checkErr);

                    return res.status(500).json({
                        message: 'Could not verify your email and phone number.'
                    });
                }

                if (results.length > 0) {
                    const existingUser = results[0];

                    if (existingUser.email.toLowerCase() === normalizedEmail) {
                        return res.status(409).json({
                            message: 'This email is already registered.'
                        });
                    }

                    if (existingUser.phone === normalizedPhone) {
                        return res.status(409).json({
                            message: 'This phone number is already registered.'
                        });
                    }
                }

                try {
                    // Hash password
                    const passwordHash = await bcrypt.hash(password, 10);

                    // Save only basic user information
                    const sql = `
                        INSERT INTO users (
                            full_name,
                            email,
                            phone,
                            password_hash
                        )
                        VALUES (?, ?, ?, ?)
                    `;

                    const values = [
                        normalizedName,
                        normalizedEmail,
                        normalizedPhone,
                        passwordHash
                    ];

                    db.query(sql, values, (err, result) => {

                        if (err) {
                            if (err.code === 'ER_DUP_ENTRY') {
                                return res.status(409).json({
                                    message: 'This email or phone number is already registered.'
                                });
                            }

                            console.error('Registration error:', err);

                            return res.status(500).json({
                                message: 'Registration failed. Please try again.'
                            });
                        }

                        return res.status(201).json({
                            message: 'Registration successful!',
                            user: {
                                id: result.insertId,
                                fullName: normalizedName,
                                email: normalizedEmail,
                                phone: normalizedPhone,
                                role: 'user'
                            }
                        });
                    });

                } catch (error) {
                    console.error('Password hashing error:', error);

                    return res.status(500).json({
                        message: 'An internal server error occurred.'
                    });
                }
            }
        );

    } catch (error) {
        console.error('Registration error:', error);

        return res.status(500).json({
            message: 'An internal server error occurred.'
        });
    }
});


// Get All Registered Users (Admin Only)
app.get('/api/admin/users', authenticateToken, requireAdmin, (req, res) => {
    const sql = `
        SELECT
            id,
            full_name,
            email,
            phone,
            role
        FROM users
        WHERE role = 'user'
        ORDER BY id DESC
    `;

    db.query(sql, (err, results) => {
        if (err) {
            console.error('Error fetching users:', err);

            return res.status(500).json({
                message: 'Could not retrieve users'
            });
        }

        res.status(200).json({
            message: 'Users retrieved successfully',
            users: results
        });
    });
});
// Delete Registered User (Admin Only)
app.delete('/api/admin/users/:id', authenticateToken, requireAdmin, (req, res) => {

    const userId = Number(req.params.id);

    if (!Number.isInteger(userId) || userId <= 0) {
        return res.status(400).json({
            message: 'Invalid user ID'
        });
    }

    const sql = `
        DELETE FROM users
        WHERE id = ? AND role = 'user'
    `;

    db.query(sql, [userId], (err, result) => {

        if (err) {
            console.error('Delete user error:', err);

            return res.status(500).json({
                message: 'Could not delete user'
            });
        }

        if (result.affectedRows === 0) {
            return res.status(404).json({
                message: 'User not found'
            });
        }

        res.status(200).json({
            message: 'User deleted successfully'
        });
    });
});
// Get All Registered Donors (Admin Only)
app.get('/api/admin/donors', authenticateToken, requireAdmin, (req, res) => {

    const sql = `
        SELECT
            u.id,
            d.id AS donor_id,
            u.full_name,
            u.email,
            u.phone,
            d.blood_group,
            d.date_of_birth,
            d.gender,
            d.address,
            d.weight,
            d.last_donation_date,
            d.available_to_donate,
            d.is_verified,
            d.latitude,
            d.longitude
        FROM users u
        INNER JOIN donors d ON u.id = d.user_id
        WHERE u.role = 'donor'
        ORDER BY u.id DESC
    `;

    db.query(sql, (err, results) => {

        if (err) {
            console.error('Error fetching donors:', err);

            return res.status(500).json({
                message: 'Could not retrieve donors'
            });
        }

        res.status(200).json({
            message: 'Donors retrieved successfully',
            donors: results
        });
    });
});

// Update Donor Verification Status (Admin Only)
app.patch(
    '/api/admin/donors/:donorId/verification',
    authenticateToken,
    requireAdmin,
    (req, res) => {
        const { donorId } = req.params;
        const { isVerified } = req.body;

        if (typeof isVerified !== 'boolean') {
            return res.status(400).json({
                message: 'Invalid verification status.'
            });
        }

        const sql = `
            UPDATE donors
            SET is_verified = ?
            WHERE id = ?
        `;

        db.query(
            sql,
            [isVerified ? 1 : 0, donorId],
            (err, result) => {
                if (err) {
                    console.error('Verification error:', err.message);

                    return res.status(500).json({
                        message: 'Could not update verification status.'
                    });
                }

                if (result.affectedRows === 0) {
                    return res.status(404).json({
                        message: 'Donor not found.'
                    });
                }

                return res.status(200).json({
                    message: isVerified
                        ? 'Donor verified successfully.'
                        : 'Donor verification removed successfully.',
                    isVerified
                });
            }
        );
    }
);

app.get('/api/donors/search', (req, res) => {

    const bloodGroup = req.query.bloodGroup;
    const latitude = Number(req.query.latitude);
    const longitude = Number(req.query.longitude);

    // Validate blood group
    const allowedBloodGroups = [
        'A+', 'A-', 'B+', 'B-',
        'AB+', 'AB-', 'O+', 'O-'
    ];

    if (!allowedBloodGroups.includes(bloodGroup)) {
        return res.status(400).json({
            message: 'Invalid blood group.'
        });
    }

    // Validate GPS coordinates
    if (
        !Number.isFinite(latitude) ||
        !Number.isFinite(longitude) ||
        latitude < -90 || latitude > 90 ||
        longitude < -180 || longitude > 180
    ) {
        return res.status(400).json({
            message: 'Valid GPS coordinates are required.'
        });
    }

    const sql = `
        SELECT
            u.id,
            u.full_name,
            u.phone,
            d.blood_group,
            d.address,
            d.is_verified,
            d.last_donation_date,

            (
                6371 * ACOS(
                    LEAST(1, GREATEST(-1,
                        COS(RADIANS(?)) *
                        COS(RADIANS(d.latitude)) *
                        COS(RADIANS(d.longitude) - RADIANS(?)) +
                        SIN(RADIANS(?)) *
                        SIN(RADIANS(d.latitude))
                    ))
                )
            ) AS distance_km

        FROM donors d

        JOIN users u ON u.id = d.user_id

        WHERE u.role = 'donor'
          AND d.blood_group = ?
          AND d.available_to_donate = 1
          AND d.latitude IS NOT NULL
          AND d.longitude IS NOT NULL

          AND (
              d.last_donation_date IS NULL
              OR d.last_donation_date <= DATE_SUB(
                  CURDATE(), INTERVAL 3 MONTH
              )
          )

        HAVING distance_km <= 5

        ORDER BY distance_km ASC
    `;

    db.query(
        sql,
        [latitude, longitude, latitude, bloodGroup],
        (err, results) => {

            if (err) {
                console.error('Donor search error:', err.message);

                return res.status(500).json({
                    message: 'Could not search for donors.'
                });
            }

            return res.status(200).json({
                count: results.length,
                donors: results
            });
        }
    );
});

// Update Donor Information (Admin Only)
app.put('/api/admin/donors/:id', authenticateToken, requireAdmin, (req, res) => {

    const donorId = Number(req.params.id);

    if (!Number.isInteger(donorId) || donorId <= 0) {
        return res.status(400).json({
            message: 'Invalid donor ID'
        });
    }

    const {
        full_name,
        email,
        phone,
        blood_group,
        date_of_birth,
        gender,
        address,
        weight,
        last_donation_date,
        available_to_donate
    } = req.body;

    if (
        !full_name?.trim() ||
        !email?.trim() ||
        !phone?.trim() ||
        !blood_group ||
        !date_of_birth ||
        !gender ||
        !address?.trim()
    ) {
        return res.status(400).json({
            message: 'Please provide all required donor information.'
        });
    }

    const userSql = `
        UPDATE users
        SET full_name = ?, email = ?, phone = ?
        WHERE id = ? AND role = 'donor'
    `;

    db.query(
        userSql,
        [full_name.trim(), email.trim().toLowerCase(), phone.trim(), donorId],
        (userErr, userResult) => {

            if (userErr) {
                console.error('Donor account update error:', userErr.message);

                return res.status(500).json({
                    message: 'Could not update donor account information.'
                });
            }

            if (userResult.affectedRows === 0) {
                return res.status(404).json({
                    message: 'Donor not found.'
                });
            }

            const donorSql = `
                UPDATE donors
                SET
                    blood_group = ?,
                    date_of_birth = ?,
                    gender = ?,
                    address = ?,
                    weight = ?,
                    last_donation_date = ?,
                    available_to_donate = ?
                WHERE user_id = ?
            `;

            const values = [
                blood_group,
                date_of_birth,
                gender,
                address.trim(),
                weight || null,
                last_donation_date || null,
                available_to_donate ? 1 : 0,
                donorId
            ];

            db.query(donorSql, values, (donorErr) => {

                if (donorErr) {
                    console.error('Donor information update error:', donorErr.message);

                    return res.status(500).json({
                        message: 'Could not update donor information.'
                    });
                }

                return res.status(200).json({
                    message: 'Donor information updated successfully.'
                });
            });
        }
    );
});

// Update User Information (Admin Only)
app.put('/api/admin/users/:id', authenticateToken, requireAdmin, (req, res) => {
    const userId = Number(req.params.id);

    if (!Number.isInteger(userId) || userId <= 0) {
        return res.status(400).json({ message: 'Invalid user ID' });
    }

    const {
        full_name,
        email,
        phone,
        blood_group,
        gender,
        date_of_birth,
        address,
        weight,
        last_donation_date,
        available_to_donate
    } = req.body;

    if (!full_name || !email || !phone || !blood_group || !address) {
        return res.status(400).json({
            message: 'Please provide all required user information.'
        });
    }

    const sql = `
        UPDATE users
        SET
            full_name = ?,
            email = ?,
            phone = ?,
            blood_group = ?,
            gender = ?,
            date_of_birth = ?,
            address = ?,
            weight = ?,
            last_donation_date = ?,
            available_to_donate = ?
        WHERE id = ? AND role = 'user'
    `;

    const values = [
        full_name,
        email,
        phone,
        blood_group,
        gender || null,
        date_of_birth || null,
        address,
        weight || null,
        last_donation_date || null,
        available_to_donate ? 1 : 0,
        userId
    ];

    db.query(sql, values, (err, result) => {
        if (err) {
            console.error('Update user error:', err);
            return res.status(500).json({
                message: 'Could not update user information.'
            });
        }

        if (result.affectedRows === 0) {
            return res.status(404).json({
                message: 'User not found.'
            });
        }

        res.status(200).json({
            message: 'User information updated successfully.'
        });
    });
});
// Register a logged-in user as a blood donor
app.post('/api/donors/register', authenticateToken, (req, res) => {

    const {
        bloodGroup,
        dateOfBirth,
        gender,
        address,
        weight,
        lastDonationDate,
        availableToDonate,
        latitude,
        longitude
    } = req.body;

    // Validate required fields
    if (
        !bloodGroup ||
        !dateOfBirth ||
        !gender ||
        typeof address !== 'string' ||
        !address.trim()
    ) {
        return res.status(400).json({
            message: 'Please complete all required donor information.'
        });
    }

    // Validate blood group
    const allowedBloodGroups = [
        'A+', 'A-', 'B+', 'B-',
        'AB+', 'AB-', 'O+', 'O-'
    ];

    if (!allowedBloodGroups.includes(bloodGroup)) {
        return res.status(400).json({
            message: 'Please select a valid blood group.'
        });
    }

    // Validate gender
    if (!['Male', 'Female', 'Other'].includes(gender)) {
        return res.status(400).json({
            message: 'Please select a valid gender.'
        });
    }

    // Validate weight
    if (
        weight !== null &&
        weight !== undefined &&
        weight !== '' &&
        (!Number.isFinite(Number(weight)) || Number(weight) <= 0)
    ) {
        return res.status(400).json({
            message: 'Please enter a valid weight.'
        });
    }

    // Validate availability
    if (typeof availableToDonate !== 'boolean') {
        return res.status(400).json({
            message: 'Please select your donation availability.'
        });
    }

    // Validate location coordinates
    const hasLatitude =
        latitude !== null &&
        latitude !== undefined &&
        String(latitude).trim() !== '';

    const hasLongitude =
        longitude !== null &&
        longitude !== undefined &&
        String(longitude).trim() !== '';

    if (hasLatitude !== hasLongitude) {
        return res.status(400).json({
            message: 'Please provide both latitude and longitude.'
        });
    }

    let lat = null;
    let lng = null;

    if (hasLatitude && hasLongitude) {
        lat = Number(latitude);
        lng = Number(longitude);

        if (
            !Number.isFinite(lat) ||
            !Number.isFinite(lng) ||
            lat < -90 || lat > 90 ||
            lng < -180 || lng > 180
        ) {
            return res.status(400).json({
                message: 'Please provide valid location coordinates.'
            });
        }
    }

    // Validate dates
    // Validate date of birth
    const isValidDate = (date) => {
        if (typeof date !== 'string') return false;

        if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
            return false;
        }

        const [year, month, day] = date.split('-').map(Number);

        const parsedDate = new Date(Date.UTC(year, month - 1, day));

        return (
            parsedDate.getUTCFullYear() === year &&
            parsedDate.getUTCMonth() === month - 1 &&
            parsedDate.getUTCDate() === day
        );
    };

    const today = new Date();

    const todayString = [
        today.getFullYear(),
        String(today.getMonth() + 1).padStart(2, '0'),
        String(today.getDate()).padStart(2, '0')
    ].join('-');

    if (!isValidDate(dateOfBirth) || dateOfBirth > todayString) {
        return res.status(400).json({
            message: 'Please provide a valid date of birth.'
        });
    }

    if (lastDonationDate) {
        if (
            !isValidDate(lastDonationDate) ||
            lastDonationDate > todayString
        ) {
            return res.status(400).json({
                message: 'Please provide a valid last donation date.'
            });
        }
    }

    // Check whether this user is already a donor
    const checkSql = `
    SELECT
        u.id,
        u.role,
        d.id AS donor_id
    FROM users u
    LEFT JOIN donors d ON d.user_id = u.id
    WHERE u.id = ?
    LIMIT 1
`;

    db.query(checkSql, [req.userId], (checkErr, results) => {

        if (checkErr) {
            console.error('Donor check error:', checkErr.message);

            return res.status(500).json({
                message: 'Could not verify donor registration.'
            });
        }

        if (results.length === 0) {
            return res.status(404).json({
                message: 'User account not found.'
            });
        }

        if (results[0].role !== 'user') {
            return res.status(403).json({
                message: 'Only normal users can register as donors.'
            });
        }

        if (results[0].donor_id !== null) {
            return res.status(409).json({
                message: 'You are already registered as a donor.'
            });
        }

        // Insert donor information into donors table
        const insertSql = `
            INSERT INTO donors (
                user_id,
                blood_group,
                date_of_birth,
                gender,
                address,
                weight,
                last_donation_date,
                available_to_donate,
                latitude,
                longitude
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `;

        const values = [
            req.userId,
            bloodGroup,
            dateOfBirth,
            gender,
            address.trim(),
            weight === '' || weight === null || weight === undefined
                ? null
                : Number(weight),
            lastDonationDate || null,
            availableToDonate ? 1 : 0,
            lat,
            lng
        ];

        db.getConnection((connectionErr, connection) => {

            if (connectionErr) {
                console.error('Database connection error:', connectionErr.message);

                return res.status(500).json({
                    message: 'Database connection failed.'
                });
            }

            connection.beginTransaction((transactionErr) => {

                if (transactionErr) {
                    connection.release();

                    return res.status(500).json({
                        message: 'Could not start transaction.'
                    });
                }

                connection.query(insertSql, values, (insertErr, result) => {

                    if (insertErr) {
                        return connection.rollback(() => {
                            connection.release();

                            if (insertErr.code === 'ER_DUP_ENTRY') {
                                return res.status(409).json({
                                    message: 'You are already registered as a donor.'
                                });
                            }

                            console.error('Donor registration error:', insertErr.message);

                            return res.status(500).json({
                                message: 'Donor registration failed.'
                            });
                        });
                    }

                    const updateRoleSql = `
                UPDATE users
                SET role = 'donor'
                WHERE id = ? AND role = 'user'
            `;

                    connection.query(updateRoleSql, [req.userId], (roleErr, roleResult) => {

                        if (roleErr || roleResult.affectedRows !== 1) {
                            return connection.rollback(() => {
                                connection.release();

                                console.error('Role update error:', roleErr?.message);

                                return res.status(500).json({
                                    message: 'Could not update user role.'
                                });
                            });
                        }


                        const notificationSql = `
    INSERT INTO notifications (
        user_id,
        title,
        message,
        type
    )
    VALUES (?, ?, ?, ?)
`;

                        const notificationValues = [
                            req.userId,
                            'Donor Registration Successful!',
                            'Your donor registration was successful. Thank you for joining the BloodSearch community!',
                            'registration'
                        ];

                        connection.query(
                            notificationSql,
                            notificationValues,
                            (notificationErr) => {

                                if (notificationErr) {
                                    console.error(
                                        'Registration notification error:',
                                        notificationErr.message
                                    );
                                }


                                const notificationSql = `
    INSERT INTO notifications (
        user_id,
        title,
        message,
        type
    )
    VALUES (?, ?, ?, ?)
`;

                                const notificationValues = [
                                    req.userId,
                                    'Donor Registration Successful!',
                                    'Your donor registration was successful. Thank you for joining the BloodSearch community!',
                                    'registration'
                                ];

                                connection.query(
                                    notificationSql,
                                    notificationValues,
                                    (notificationErr) => {

                                        if (notificationErr) {
                                            console.error(
                                                'Registration notification error:',
                                                notificationErr.message
                                            );
                                        }

                                        connection.commit((commitErr) => {

                                            if (commitErr) {
                                                return connection.rollback(() => {
                                                    connection.release();

                                                    return res.status(500).json({
                                                        message: 'Donor registration could not be completed.'
                                                    });
                                                });
                                            }

                                            connection.release();

                                            return res.status(201).json({
                                                message: 'Donor registration successful!',
                                                donorId: result.insertId,
                                                role: 'donor'
                                            });
                                        });
                                    }
                                );

                            }
                        );

                    });
                });
            });
        }); // Close db.getConnection
    }); // Close checkSql query
}); // Close donor registration API

// Create a New Blood Request
app.post('/api/blood-requests', authenticateToken, (req, res) => {
    const {
        bloodGroup,
        unitsRequired,
        hospitalName,
        address,
        latitude,
        longitude,
        contactNumber,
        requiredDate,
        details
    } = req.body;

    const allowedBloodGroups = [
        'A+', 'A-', 'B+', 'B-',
        'AB+', 'AB-', 'O+', 'O-'
    ];

    if (!allowedBloodGroups.includes(bloodGroup)) {
        return res.status(400).json({
            message: 'Please select a valid blood group.'
        });
    }

    if (
        !Number.isInteger(Number(unitsRequired)) ||
        Number(unitsRequired) < 1 ||
        !hospitalName?.trim() ||
        !address?.trim() ||
        !contactNumber?.trim() ||
        !requiredDate
    ) {
        return res.status(400).json({
            message: 'Please complete all required fields.'
        });
    }

    const lat = Number(latitude);
    const lng = Number(longitude);

    if (
        latitude === undefined || latitude === null ||
        longitude === undefined || longitude === null ||
        !Number.isFinite(lat) ||
        !Number.isFinite(lng) ||
        lat < -90 || lat > 90 ||
        lng < -180 || lng > 180
    ) {
        return res.status(400).json({
            message: 'Please provide valid location coordinates.'
        });
    }

    const sql = `
        INSERT INTO blood_requests (
            user_id,
            blood_group,
            units_required,
            hospital_name,
            address,
            latitude,
            longitude,
            contact_number,
            required_date,
            details
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    const values = [
        req.userId,
        bloodGroup,
        Number(unitsRequired),
        hospitalName.trim(),
        address.trim(),
        lat,
        lng,
        contactNumber.trim(),
        requiredDate,
        details?.trim() || null
    ];


    db.query(sql, values, (err, result) => {
        if (err) {
            console.error('Blood request error:', err.message);

            return res.status(500).json({
                message: 'Could not submit blood request.'
            });
        }

        const requestId = result.insertId;

        // Find eligible donors within 5 KM
        const donorSql = `
        SELECT
            d.id AS donor_id,
            d.user_id,
            d.blood_group,
            (
                6371 * ACOS(
                    LEAST(1, GREATEST(-1,
                        COS(RADIANS(?)) *
                        COS(RADIANS(d.latitude)) *
                        COS(RADIANS(d.longitude) - RADIANS(?)) +
                        SIN(RADIANS(?)) *
                        SIN(RADIANS(d.latitude))
                    ))
                )
            ) AS distance_km

        FROM donors d
        INNER JOIN users u ON u.id = d.user_id

        WHERE d.blood_group = ?
          AND d.user_id != ?
          AND d.available_to_donate = 1
          AND d.latitude IS NOT NULL
          AND d.longitude IS NOT NULL
          AND (
              d.last_donation_date IS NULL
              OR d.last_donation_date <= DATE_SUB(
                  CURDATE(), INTERVAL 3 MONTH
              )
          )

        HAVING distance_km <= 5
    `;

        db.query(
            donorSql,
            [lat, lng, lat, bloodGroup, req.userId],
            (donorErr, donors) => {

                if (donorErr) {
                    console.error(
                        'Nearby donor search error:',
                        donorErr.message
                    );

                    return res.status(201).json({
                        message: 'Blood request submitted successfully, but nearby notifications could not be created.',
                        requestId
                    });
                }

                if (donors.length === 0) {
                    return res.status(201).json({
                        message: 'Blood request submitted successfully. No eligible nearby donors were found.',
                        requestId,
                        notifiedDonors: 0
                    });
                }

                const notificationValues = donors.map(donor => [
                    donor.user_id,
                    'Nearby Blood Request!',
                    `${bloodGroup} blood is needed at ${hospitalName}, ${address}. Please check the BloodSearch website for request details.`,
                    'blood_request',
                    requestId
                ]);

                const notificationSql = `
    INSERT INTO notifications (
        user_id,
        title,
        message,
        type,
        blood_request_id
    )
    VALUES ?
`;

                db.query(
                    notificationSql,
                    [notificationValues],
                    (notificationErr) => {

                        if (notificationErr) {
                            console.error(
                                'Nearby notification error:',
                                notificationErr.message
                            );

                            return res.status(201).json({
                                message: 'Blood request submitted, but notifications could not be created.',
                                requestId
                            });
                        }

                        return res.status(201).json({
                            message: 'Blood request submitted successfully!',
                            requestId,
                            notifiedDonors: donors.length
                        });
                    }
                );
            }
        );
    });

});


// Donor Responds to a Blood Request
app.post(
    '/api/blood-requests/:requestId/respond',
    authenticateToken,
    (req, res) => {
        const requestId = Number(req.params.requestId);
        const donorUserId = req.userId;

        if (!Number.isInteger(requestId) || requestId < 1) {
            return res.status(400).json({
                message: 'Invalid blood request ID.'
            });
        }


        const requestSql = `
    SELECT
        id,
        user_id,
        blood_group,
        hospital_name,
        status,
        latitude,
        longitude
    FROM blood_requests
    WHERE id = ?
`;


        db.query(requestSql, [requestId], (err, requests) => {
            if (err) {
                return res.status(500).json({
                    message: 'Could not check blood request.'
                });
            }

            if (requests.length === 0 || requests[0].status !== 'active') {
                return res.status(404).json({
                    message: 'Blood request is not available.'
                });
            }

            const bloodRequest = requests[0];

            if (Number(bloodRequest.user_id) === Number(donorUserId)) {
                return res.status(403).json({
                    message: 'You cannot respond to your own blood request.'
                });
            }


            const donorSql = `
    SELECT d.id
    FROM donors d
    WHERE d.user_id = ?
      AND d.blood_group = ?
      AND d.available_to_donate = 1
      AND d.latitude IS NOT NULL
      AND d.longitude IS NOT NULL
      AND (
          d.last_donation_date IS NULL
          OR d.last_donation_date <= DATE_SUB(
              CURDATE(), INTERVAL 3 MONTH
          )
      )
      AND (
          6371 * ACOS(
              LEAST(1, GREATEST(-1,
                  COS(RADIANS(?)) *
                  COS(RADIANS(d.latitude)) *
                  COS(RADIANS(d.longitude) - RADIANS(?)) +
                  SIN(RADIANS(?)) *
                  SIN(RADIANS(d.latitude))
              ))
          )
      ) <= 5
`;

            db.query(
                donorSql,
                [
                    donorUserId,
                    bloodRequest.blood_group,
                    bloodRequest.latitude,
                    bloodRequest.longitude,
                    bloodRequest.latitude
                ],
                (donorErr, donors) => {
                    if (donorErr) {
                        return res.status(500).json({
                            message: 'Could not verify donor information.'
                        });
                    }

                    if (donors.length === 0) {
                        return res.status(403).json({
                            message: 'You are not currently eligible to respond.'
                        });
                    }

                    const insertSql = `
                    INSERT INTO blood_request_responses (
                        blood_request_id,
                        donor_user_id
                    )
                    VALUES (?, ?)
                `;

                    db.query(
                        insertSql,
                        [requestId, donorUserId],
                        (insertErr) => {
                            if (insertErr) {
                                if (insertErr.code === 'ER_DUP_ENTRY') {
                                    return res.status(409).json({
                                        message: 'You have already responded to this request.'
                                    });
                                }

                                console.error('Donor response error:', insertErr.message);

                                return res.status(500).json({
                                    message: 'Could not submit your response.'
                                });
                            }

                            // Notify the requester
                            const notificationSql = `
                            INSERT INTO notifications (
                                user_id,
                                title,
                                message,
                                type,
                                blood_request_id
                            )
                            VALUES (?, ?, ?, ?, ?)
                        `;

                            const notificationValues = [
                                bloodRequest.user_id,
                                'New Donor Response!',
                                `A donor is interested in donating ${bloodRequest.blood_group} blood for your request at ${bloodRequest.hospital_name}.`,
                                'blood_request',
                                requestId
                            ];

                            db.query(
                                notificationSql,
                                notificationValues,
                                (notificationErr) => {
                                    if (notificationErr) {
                                        console.error(
                                            'Requester notification error:',
                                            notificationErr.message
                                        );

                                        return res.status(201).json({
                                            message: 'Your response was submitted, but requester notification could not be created.'
                                        });
                                    }

                                    return res.status(201).json({
                                        message: 'Your response has been submitted successfully! The requester has been notified.'
                                    });
                                }
                            );
                        }
                    );
                });
        });
    }
);



// Get Donor Responses for a Blood Request
app.get(
    '/api/blood-requests/:requestId/responses',
    authenticateToken,
    (req, res) => {
        const requestId = Number(req.params.requestId);

        if (!Number.isInteger(requestId) || requestId < 1) {
            return res.status(400).json({
                message: 'Invalid blood request ID.'
            });
        }

        const sql = `
            SELECT
                r.id AS response_id,
                r.status AS response_status,
                r.created_at AS response_date,
                u.full_name AS donor_name,
                u.phone AS donor_phone,
                d.blood_group AS donor_blood_group
            FROM blood_requests br
            INNER JOIN blood_request_responses r
                ON r.blood_request_id = br.id
            INNER JOIN users u
                ON u.id = r.donor_user_id
            INNER JOIN donors d
                ON d.user_id = u.id
            WHERE br.id = ?
              AND br.user_id = ?
            ORDER BY r.created_at DESC
        `;

        db.query(sql, [requestId, req.userId], (err, results) => {
            if (err) {
                console.error('Donor response fetch error:', err.message);

                return res.status(500).json({
                    message: 'Could not load donor responses.'
                });
            }

            return res.status(200).json({
                message: 'Donor responses loaded successfully.',
                responses: results
            });
        });
    }
);


// Accept or Reject a Donor Response
app.patch(
    '/api/blood-responses/:responseId/status',
    authenticateToken,
    (req, res) => {
        const responseId = Number(req.params.responseId);
        const { status } = req.body;

        if (!Number.isInteger(responseId) || responseId < 1) {
            return res.status(400).json({
                message: 'Invalid response ID.'
            });
        }

        if (!['accepted', 'rejected'].includes(status)) {
            return res.status(400).json({
                message: 'Invalid response status.'
            });
        }

        const sql = `
            UPDATE blood_request_responses r
            INNER JOIN blood_requests br
                ON br.id = r.blood_request_id
            SET r.status = ?
            WHERE r.id = ?
              AND br.user_id = ?
              AND r.status = 'pending'
        `;

        db.query(
            sql,
            [status, responseId, req.userId],
            (err, result) => {
                if (err) {
                    console.error('Response status update error:', err.message);

                    return res.status(500).json({
                        message: 'Could not update donor response.'
                    });
                }

                if (result.affectedRows === 0) {
                    return res.status(404).json({
                        message: 'Response not found or already processed.'
                    });
                }

                // Get donor information
                const donorSql = `
                    SELECT
                        r.donor_user_id,
                        br.blood_group,
                        br.hospital_name,
                        br.id AS request_id
                    FROM blood_request_responses r
                    INNER JOIN blood_requests br
                        ON br.id = r.blood_request_id
                    WHERE r.id = ?
                `;

                db.query(donorSql, [responseId], (donorErr, donors) => {
                    if (donorErr || donors.length === 0) {
                        console.error('Donor lookup error:', donorErr?.message);

                        return res.status(200).json({
                            message: `Response ${status} successfully, but donor notification could not be created.`,
                            status
                        });
                    }

                    const donor = donors[0];

                    const title = status === 'accepted'
                        ? 'Your Donation Offer Has Been Accepted!'
                        : 'Your Donation Offer Has Been Rejected.';

                    const message = status === 'accepted'
                        ? `Your offer to donate ${donor.blood_group} blood at ${donor.hospital_name} has been accepted. Please contact the requester.`
                        : `Your offer to donate ${donor.blood_group} blood at ${donor.hospital_name} was rejected. Thank you for your willingness to help.`;

                    const notificationSql = `
                        INSERT INTO notifications (
                            user_id,
                            title,
                            message,
                            type,
                            blood_request_id
                        )
                        VALUES (?, ?, ?, ?, ?)
                    `;

                    db.query(
                        notificationSql,
                        [
                            donor.donor_user_id,
                            title,
                            message,
                            'blood_request',
                            donor.request_id
                        ],
                        (notificationErr) => {
                            if (notificationErr) {
                                console.error(
                                    'Donor notification error:',
                                    notificationErr.message
                                );

                                return res.status(200).json({
                                    message: `Response ${status} successfully, but donor notification could not be created.`,
                                    status
                                });
                            }

                            return res.status(200).json({
                                message: `Donor response ${status} successfully! Donor has been notified.`,
                                status
                            });
                        }
                    );
                });
            }
        );
    }
);



// Get My Blood Requests
app.get('/api/my-blood-requests', authenticateToken, (req, res) => {

    const sql = `
        SELECT
            br.*,
            COUNT(r.id) AS total_responses
        FROM blood_requests br
        LEFT JOIN blood_request_responses r
            ON r.blood_request_id = br.id
        WHERE br.user_id = ?
        GROUP BY br.id
        ORDER BY br.created_at DESC
    `;

    db.query(sql, [req.userId], (err, results) => {
        if (err) {
            console.error('My blood requests error:', err.message);

            return res.status(500).json({
                message: 'Could not load your blood requests.'
            });
        }

        return res.status(200).json({
            requests: results
        });
    });
});


// Update or Delete Blood Request
app.patch(
    '/api/blood-requests/:requestId/status',
    authenticateToken,
    (req, res) => {
        const requestId = Number(req.params.requestId);
        const { status } = req.body;

        if (!Number.isInteger(requestId) || requestId < 1) {
            return res.status(400).json({
                message: 'Invalid blood request ID.'
            });
        }

        if (!['fulfilled', 'cancelled'].includes(status)) {
            return res.status(400).json({
                message: 'Invalid request status.'
            });
        }

        db.getConnection((connectionErr, connection) => {
            if (connectionErr) {
                return res.status(500).json({
                    message: 'Database connection failed.'
                });
            }

            connection.beginTransaction(transactionErr => {
                if (transactionErr) {
                    connection.release();

                    return res.status(500).json({
                        message: 'Could not start transaction.'
                    });
                }

                const rollback = (message, statusCode = 500) => {
                    connection.rollback(() => {
                        connection.release();
                        return res.status(statusCode).json({ message });
                    });
                };

                const findSql = `
                    SELECT id
                    FROM blood_requests
                    WHERE id = ?
                      AND user_id = ?
                      AND status = 'active'
                    FOR UPDATE
                `;

                connection.query(
                    findSql,
                    [requestId, req.userId],
                    (findErr, requests) => {
                        if (findErr) {
                            return rollback('Could not find blood request.');
                        }

                        if (requests.length === 0) {
                            return rollback(
                                'Request not found or already processed.',
                                404
                            );
                        }

                        if (status === 'fulfilled') {
                            const updateSql = `
                                UPDATE blood_requests
                                SET status = 'fulfilled'
                                WHERE id = ?
                                  AND user_id = ?
                            `;

                            connection.query(
                                updateSql,
                                [requestId, req.userId],
                                updateErr => {
                                    if (updateErr) {
                                        return rollback(
                                            'Could not update blood request.'
                                        );
                                    }

                                    connection.commit(commitErr => {
                                        if (commitErr) {
                                            return rollback(
                                                'Could not save request status.'
                                            );
                                        }

                                        connection.release();

                                        return res.status(200).json({
                                            message: 'Blood request fulfilled successfully!',
                                            status: 'fulfilled'
                                        });
                                    });
                                }
                            );

                            return;
                        }

                        // Delete notifications related to this request
                        const deleteNotificationsSql = `
                            DELETE FROM notifications
                            WHERE blood_request_id = ?
                        `;

                        connection.query(
                            deleteNotificationsSql,
                            [requestId],
                            notificationErr => {
                                if (notificationErr) {
                                    return rollback(
                                        'Could not delete related notifications.'
                                    );
                                }

                                // Delete blood request.
                                // Donor responses are deleted automatically
                                // because of ON DELETE CASCADE.
                                const deleteRequestSql = `
                                    DELETE FROM blood_requests
                                    WHERE id = ?
                                      AND user_id = ?
                                `;

                                connection.query(
                                    deleteRequestSql,
                                    [requestId, req.userId],
                                    deleteErr => {
                                        if (deleteErr) {
                                            return rollback(
                                                'Could not delete blood request.'
                                            );
                                        }

                                        connection.commit(commitErr => {
                                            if (commitErr) {
                                                return rollback(
                                                    'Could not complete cancellation.'
                                                );
                                            }

                                            connection.release();

                                            return res.status(200).json({
                                                message: 'Blood request and related responses deleted successfully!',
                                                deleted: true
                                            });
                                        });
                                    }
                                );
                            }
                        );
                    }
                );
            });
        });
    }
);




// Get Blood Request Details from Notification
app.get('/api/blood-requests/:requestId', authenticateToken, (req, res) => {
    const requestId = Number(req.params.requestId);

    if (!Number.isInteger(requestId) || requestId < 1) {
        return res.status(400).json({
            message: 'Invalid blood request ID.'
        });
    }

    const sql = `
        SELECT
            br.id,
            br.blood_group,
            br.units_required,
            br.hospital_name,
            br.address,
            br.latitude,
            br.longitude,
            br.contact_number,
            br.required_date,
            br.details,
            br.status,
            br.created_at
        FROM blood_requests br
        INNER JOIN notifications n
            ON n.blood_request_id = br.id
        WHERE br.id = ?
          AND n.user_id = ?
          AND n.type = 'blood_request'
        LIMIT 1
    `;

    db.query(sql, [requestId, req.userId], (err, results) => {
        if (err) {
            console.error('Blood request details error:', err.message);

            return res.status(500).json({
                message: 'Could not load blood request details.'
            });
        }

        if (results.length === 0) {
            return res.status(404).json({
                message: 'Blood request not found or access denied.'
            });
        }

        return res.status(200).json({
            message: 'Blood request details loaded successfully.',
            request: results[0]
        });
    });
});



// Start Server
app.listen(PORT, () => {
    console.log(`BloodSearch backend running at http://localhost:${PORT}`);
});