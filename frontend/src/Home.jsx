import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import './Home.css'

function Home() {
    const [donors, setDonors] = useState([])
    const [searchError, setSearchError] = useState('')
    const [isSearching, setIsSearching] = useState(false)
    const [hasSearched, setHasSearched] = useState(false)
    const navigate = useNavigate()
    const [notifications, setNotifications] = useState([])
    const [showNotifications, setShowNotifications] = useState(false)
    const [notificationLoading, setNotificationLoading] = useState(false)
    const [selectedBloodRequest, setSelectedBloodRequest] = useState(null)
    const [showBloodRequestDetails, setShowBloodRequestDetails] = useState(false)
    const [donating, setDonating] = useState(false)
    const [donateMessage, setDonateMessage] = useState('')

    const [user, setUser] = useState(() => {
        try {
            return JSON.parse(localStorage.getItem('bloodsearchUser')) || null
        } catch {
            return null
        }
    })

    const loadNotifications = async () => {
        const token = localStorage.getItem('bloodsearchToken')

        if (!token) return

        setNotificationLoading(true)

        try {
            const response = await fetch(
                'http://localhost:5000/api/notifications',
                {
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            )

            const data = await response.json()

            if (!response.ok) {
                throw new Error(data.message || 'Could not load notifications.')
            }

            setNotifications(data.notifications || [])

        } catch (error) {
            console.error('Notification error:', error.message)
        } finally {
            setNotificationLoading(false)
        }
    }


    const handleMarkAsRead = async (notification) => {
        const token = localStorage.getItem('bloodsearchToken')

        if (!token) return

        try {
            // Mark notification as read
            if (!notification.is_read) {
                const readResponse = await fetch(
                    `http://localhost:5000/api/notifications/${notification.id}/read`,
                    {
                        method: 'PATCH',
                        headers: {
                            Authorization: `Bearer ${token}`
                        }
                    }
                )

                const readData = await readResponse.json()

                if (!readResponse.ok) {
                    throw new Error(readData.message || 'Could not update notification.')
                }

                setNotifications(previous =>
                    previous.map(item =>
                        item.id === notification.id
                            ? { ...item, is_read: 1 }
                            : item
                    )
                )
            }
            // If requester receives a donor response
            if (notification.title === 'New Donor Response!') {
                setShowNotifications(false)
                window.location.href = '/my-blood-requests'
                return
            }

            // Load related blood request details
            if (
                notification.type === 'blood_request' &&
                notification.blood_request_id
            ) {
                const response = await fetch(
                    `http://localhost:5000/api/blood-requests/${notification.blood_request_id}`,
                    {
                        headers: {
                            Authorization: `Bearer ${token}`
                        }
                    }
                )

                const data = await response.json()

                if (!response.ok) {
                    throw new Error(data.message || 'Could not load blood request.')
                }

                setSelectedBloodRequest(data.request)
                setShowBloodRequestDetails(true)
            }

        } catch (error) {
            console.error('Notification error:', error.message)
            alert(error.message)
        }
    }




    const handleLogout = () => {
        localStorage.removeItem('bloodsearchUser')
        localStorage.removeItem('bloodsearchToken')

        setUser(null)
        navigate('/')
    }

    const bloodGroups = [
        'A+', 'A-', 'B+', 'B-',
        'AB+', 'AB-', 'O+', 'O-',
    ]

    const handleSearch = async (event) => {
        event.preventDefault();

        const formData = new FormData(event.currentTarget);
        const bloodGroup = formData.get('bloodGroup');

        setSearchError('');
        setDonors([]);
        setHasSearched(false);

        if (!bloodGroup) {
            setSearchError('Please select a blood group.');
            return;
        }

        if (!navigator.geolocation) {
            setSearchError('Geolocation is not supported by your browser.');
            return;
        }

        setIsSearching(true);

        try {
            // Get user's current GPS location
            const position = await new Promise((resolve, reject) => {
                navigator.geolocation.getCurrentPosition(
                    resolve,
                    reject,
                    {
                        enableHighAccuracy: true,
                        timeout: 15000,
                        maximumAge: 0
                    }
                );
            });

            const latitude = position.coords.latitude;
            const longitude = position.coords.longitude;

            console.log('User Latitude:', latitude);
            console.log('User Longitude:', longitude);

            const params = new URLSearchParams({
                bloodGroup,
                latitude: latitude.toString(),
                longitude: longitude.toString()
            });

            const response = await fetch(
                `http://localhost:5000/api/donors/search?${params.toString()}`
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || 'Could not search for donors.');
            }

            setDonors(data.donors || []);
            setHasSearched(true);

        } catch (error) {
            console.error('Donor search error:', error);

            if (error.code === 1) {
                setSearchError('Location permission denied. Please allow location access.');
            } else if (error.code === 2) {
                setSearchError('Unable to detect your location. Please try again.');
            } else if (error.code === 3) {
                setSearchError('Location request timed out. Please try again.');
            } else {
                setSearchError(error.message || 'Could not connect to the backend server.');
            }

        } finally {
            setIsSearching(false);
        }
    };

    const handleDonate = async () => {
        const token = localStorage.getItem('bloodsearchToken')

        if (!token) return

        setDonating(true)
        setDonateMessage('')

        try {
            const response = await fetch(
                `http://localhost:5000/api/blood-requests/${selectedBloodRequest.id}/respond`,
                {
                    method: 'POST',
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            )

            const data = await response.json()

            if (!response.ok) {
                throw new Error(data.message || 'Could not submit response.')
            }

            setDonateMessage('❤️ Thank you! Your response has been submitted.')

        } catch (error) {
            setDonateMessage(error.message)
        } finally {
            setDonating(false)
        }
    }


    return (
        <div className="home-page">

            {/* Navigation Bar */}
            <header className="home-navbar">
                <div className="home-nav-container">

                    <Link to="/" className="home-logo">
                        <span>♥</span> Blood<span>Search</span>
                    </Link>

                    <nav className="home-nav-links">
                        <a href="#home">Home</a>
                        <a href="#find-donors">Find Donors</a>
                        <a href="#how-it-works">How It Works</a>
                        <a href="#about">About Us</a>
                    </nav>


                    <div className="home-nav-buttons">
                        {user ? (
                            <>
                                {/* Notification Bell */}
                                <div style={{ position: 'relative' }}>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            const nextState = !showNotifications
                                            setShowNotifications(nextState)

                                            if (nextState) {
                                                loadNotifications()
                                            }
                                        }}
                                        style={{
                                            position: 'relative',
                                            border: 'none',
                                            background: 'transparent',
                                            padding: '5px',
                                            cursor: 'pointer',
                                            fontSize: '22px',
                                            boxShadow: 'none'
                                        }}
                                        title="Notifications"
                                    >
                                        <span style={{ fontSize: '22px' }}>🔔</span>
                                        {notifications.some(n => !Boolean(n.is_read)) && (
                                            <span style={{
                                                position: 'absolute',
                                                top: '-5px',
                                                right: '-5px',
                                                background: '#dc2626',
                                                color: 'white',
                                                borderRadius: '50%',
                                                minWidth: '18px',
                                                height: '18px',
                                                fontSize: '11px',
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center'
                                            }}>
                                                {notifications.filter(n => !Boolean(n.is_read)).length}
                                            </span>
                                        )}
                                    </button>

                                    {/* Notification Panel */}
                                    {showNotifications && (
                                        <div style={{
                                            position: 'absolute',
                                            top: '48px',
                                            right: 0,
                                            width: '320px',
                                            maxHeight: '400px',
                                            overflowY: 'auto',
                                            background: 'white',
                                            border: '1px solid #eee',
                                            borderRadius: '12px',
                                            padding: '15px',
                                            boxShadow: '0 5px 20px rgba(0,0,0,0.15)',
                                            zIndex: 1000
                                        }}>
                                            <h3>Notifications</h3>

                                            {notificationLoading ? (
                                                <p>Loading notifications...</p>
                                            ) : notifications.length === 0 ? (
                                                <p>No notifications yet.</p>
                                            ) : (
                                                notifications.map(notification => (
                                                    <div
                                                        key={notification.id}
                                                        onClick={() => handleMarkAsRead(notification)}
                                                        style={{
                                                            padding: '12px',
                                                            marginTop: '8px',
                                                            borderRadius: '8px',
                                                            background: Boolean(notification.is_read)
                                                                ? '#f9fafb'
                                                                : '#fff1f2',
                                                            cursor: 'pointer'
                                                        }}
                                                    >
                                                        <strong>{notification.title}</strong>
                                                        <p>{notification.message}</p>
                                                        <small>
                                                            {Boolean(notification.is_read) ? 'Read' : 'Unread'}
                                                        </small>
                                                    </div>
                                                ))
                                            )}
                                        </div>
                                    )}
                                </div>

                                {/* User Greeting */}
                                <span className="home-user-greeting">
                                    Welcome, {user.fullName}
                                </span>

                                <Link
                                    to="/profile"
                                    className="home-login-btn"
                                    style={{ textDecoration: 'none' }}
                                >
                                    My Profile
                                </Link>
                                <Link
                                    to="/my-blood-requests"
                                    className="home-login-btn"
                                    style={{ textDecoration: 'none' }}
                                >
                                    My Blood Requests
                                </Link>

                                <button
                                    type="button"
                                    className="home-login-btn"
                                    onClick={handleLogout}
                                >
                                    Logout
                                </button>
                            </>
                        ) : (
                            <>
                                <Link to="/login" className="home-login-btn">
                                    Login
                                </Link>

                                <Link to="/register" className="home-register-btn">
                                    Register
                                </Link>
                            </>
                        )}
                    </div>


                </div>
            </header>

            {/* Hero Section */}
            <section className="hero-section" id="home">
                <div className="hero-container">

                    <div className="hero-content">

                        <div className="hero-badge">
                            <span>♥</span> EVERY DROP COUNTS
                        </div>

                        <h1>
                            Donate Blood,
                            <br />
                            <span>Save Lives.</span>
                        </h1>

                        <p>
                            A single donation can make a big difference.
                            Connect with blood donors and help someone get
                            the blood they need at the right time.
                        </p>


                        <div className="hero-buttons">
                            <a href="#find-donors" className="hero-primary-btn">
                                Find Blood Donors <span>→</span>
                            </a>

                            <Link to="/blood-request" className="hero-secondary-btn">
                                Request Blood
                            </Link>

                            {!user && (
                                <Link to="/register" className="hero-secondary-btn">
                                    Register Now
                                </Link>
                            )}
                        </div>


                        <div className="hero-note">
                            <span>♥</span>
                            Be someone's reason to smile today.
                        </div>

                    </div>

                    <div className="hero-visual">
                        <div className="hero-circle">
                            <div className="hero-heart">♥</div>
                            <div className="hero-drop">+</div>
                        </div>

                        <div className="floating-card floating-card-top">
                            <span className="floating-icon">♥</span>
                            <div>
                                <strong>Give Blood</strong>
                                <p>Give the gift of life</p>
                            </div>
                        </div>

                        <div className="floating-card floating-card-bottom">
                            <span className="floating-check">✓</span>
                            <div>
                                <strong>Every Donor Matters</strong>
                                <p>Your kindness can save a life</p>
                            </div>
                        </div>
                    </div>

                </div>
            </section>

            {/* Find Donors Section */}
            <section className="find-section" id="find-donors">
                <div className="section-heading">
                    <span className="section-label">FIND A DONOR</span>
                    <h2>Find the Right Blood Donor</h2>
                    <p>
                        Search by blood group and location to find potential donors.
                    </p>
                </div>

                <form className="donor-search-form" onSubmit={handleSearch}>

                    <div className="search-field">
                        <label htmlFor="bloodGroup">Blood Group</label>

                        <select id="bloodGroup" name="bloodGroup" required>
                            <option value="">Select blood group</option>

                            {bloodGroups.map((group) => (
                                <option key={group} value={group}>
                                    {group}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="search-field">
                        <label>Your Current Location</label>

                        <input
                            type="text"
                            value="Automatic GPS Location"
                            readOnly
                        />

                        <small>
                            Your current location will be detected automatically.
                        </small>
                    </div>

                    <button type="submit" className="donor-search-btn">
                        <span>⌕</span> Search Donors
                    </button>

                </form>

                <p className="search-disclaimer">
                    Donor availability and eligibility must be confirmed before donation.
                </p>
                {searchError && (
                    <p className="search-error">{searchError}</p>
                )}

                {isSearching && (
                    <p className="search-loading">Searching for donors...</p>
                )}

                {hasSearched && !isSearching && (
                    <div className="donor-results">
                        <h2>Search Results</h2>

                        {donors.length > 0 ? (
                            <div className="donor-list">

                                {donors.map((donor) => (
                                    <div className="donor-card" key={donor.id}>

                                        <div className="donor-card-header">
                                            <div className="donor-avatar">
                                                {donor.full_name?.charAt(0).toUpperCase()}
                                            </div>


                                            <div className="donor-info">
                                                <h3>{donor.full_name}</h3>

                                                <span className="blood-group-badge">
                                                    {donor.blood_group}
                                                </span>

                                                {Boolean(donor.is_verified) && (
                                                    <span
                                                        style={{
                                                            display: 'inline-block',
                                                            marginTop: '8px',
                                                            padding: '5px 12px',
                                                            borderRadius: '20px',
                                                            backgroundColor: '#dcfce7',
                                                            color: '#15803d',
                                                            fontSize: '12px',
                                                            fontWeight: 'bold'
                                                        }}
                                                    >
                                                        ✓ Verified Donor
                                                    </span>
                                                )}
                                            </div>

                                        </div>

                                        <div className="donor-card-details">
                                            <p>
                                                <strong>Address:</strong>{" "}
                                                {donor.address}
                                            </p>

                                            <p>
                                                <strong>Distance:</strong>{" "}
                                                {Number(donor.distance_km).toFixed(2)} KM
                                            </p>

                                            <p>
                                                <strong>Phone:</strong>{" "}
                                                {donor.phone || "Not provided"}
                                            </p>
                                        </div>

                                        {donor.phone && (
                                            <a
                                                href={`tel:${donor.phone}`}
                                                className="contact-donor-btn"
                                            >
                                                Contact Donor
                                            </a>
                                        )}

                                    </div>
                                ))}

                            </div>
                        ) : (
                            <p>No donors found for this blood group and location.</p>
                        )}
                    </div>
                )}
            </section>

            {/* How It Works */}
            <section className="how-section" id="how-it-works">
                <div className="section-heading">
                    <span className="section-label">SIMPLE PROCESS</span>
                    <h2>How BloodSearch Works</h2>
                    <p>
                        Three simple steps to connect people who need blood
                        with potential donors.
                    </p>
                </div>

                <div className="steps-container">

                    <article className="step-card">
                        <div className="step-number">01</div>
                        <div className="step-icon">👤</div>
                        <h3>Create an Account</h3>
                        <p>
                            Register with your basic information and create
                            your BloodSearch account.
                        </p>
                    </article>

                    <div className="step-arrow">→</div>

                    <article className="step-card">
                        <div className="step-number">02</div>
                        <div className="step-icon">🔎</div>
                        <h3>Find a Donor</h3>
                        <p>
                            Search for potential donors using the required
                            blood group and location.
                        </p>
                    </article>

                    <div className="step-arrow">→</div>

                    <article className="step-card">
                        <div className="step-number">03</div>
                        <div className="step-icon">♥</div>
                        <h3>Connect and Help</h3>
                        <p>
                            Contact a potential donor and coordinate with
                            a qualified blood donation center.
                        </p>
                    </article>

                </div>
            </section>

            {/* Blood Groups */}
            <section className="blood-groups-section">
                <div className="section-heading">
                    <span className="section-label">BLOOD TYPES</span>
                    <h2>Explore Blood Groups</h2>
                    <p>
                        Select a blood group to learn which type you need
                        to search for.
                    </p>
                </div>

                <div className="blood-groups-grid">
                    {bloodGroups.map((group) => (
                        <a
                            href="#find-donors"
                            className="blood-group-card"
                            key={group}
                            onClick={() => {
                                const select = document.getElementById('bloodGroup')

                                if (select) {
                                    select.value = group
                                }
                            }}
                        >
                            <div className="blood-group-icon">♥</div>
                            <h3>{group}</h3>
                            <span>Find Donors →</span>
                        </a>
                    ))}
                </div>
            </section>

            {/* About / Why BloodSearch */}
            <section className="about-section" id="about">
                <div className="about-content">

                    <span className="section-label">WHY BLOODSEARCH?</span>

                    <h2>
                        Connecting Hearts,
                        <br />
                        <span>Saving Lives.</span>
                    </h2>

                    <p>
                        BloodSearch aims to make it easier for people to find
                        potential blood donors. Our goal is to help communities
                        connect quickly and make blood donation information
                        easier to access.
                    </p>

                    <div className="about-features">
                        <div>
                            <span>✓</span>
                            Search by blood group
                        </div>

                        <div>
                            <span>✓</span>
                            Search by location
                        </div>

                        <div>
                            <span>✓</span>
                            Easy donor registration
                        </div>

                        <div>
                            <span>✓</span>
                            Community-focused platform
                        </div>
                    </div>

                    <Link to="/register" className="about-cta">
                        Join Our Community →
                    </Link>

                </div>

                <div className="about-visual">
                    <div className="about-heart-circle">
                        <span>♥</span>
                    </div>

                    <div className="about-quote">
                        <span>“</span>
                        A little kindness can make a big difference.
                    </div>
                </div>
            </section>

            {/* Call to Action */}
            <section className="cta-section">
                <div className="cta-heart">♥</div>

                <h2>Join BloodSearch. Make a Difference.</h2>

                <p>
                    Create your account and connect with a community
                    dedicated to helping people in need.
                </p>

                <Link to="/register" className="cta-button">
                    Create Your Account →
                </Link>
            </section>

            {/* Footer */}
            <footer className="home-footer">
                <div className="footer-container">

                    <div className="footer-brand">
                        <Link to="/" className="home-logo">
                            <span>♥</span> Blood<span>Search</span>
                        </Link>

                        <p>
                            Connecting people with potential blood donors
                            and helping communities support one another.
                        </p>
                    </div>

                    <div className="footer-links">
                        <h3>Quick Links</h3>
                        <a href="#home">Home</a>
                        <a href="#find-donors">Find Donors</a>
                        <a href="#how-it-works">How It Works</a>
                    </div>

                    <div className="footer-links">
                        <h3>Account</h3>
                        <Link to="/login">Login</Link>
                        <Link to="/register">Register</Link>
                    </div>

                </div>

                <div className="footer-bottom">
                    <p>
                        © {new Date().getFullYear()} BloodSearch.
                        Connecting hearts, saving lives.
                    </p>

                    <p>
                        Blood donation eligibility must be assessed by
                        qualified healthcare professionals.
                    </p>
                </div>
            </footer>

            {/* Blood Request Details Popup */}
            {showBloodRequestDetails && selectedBloodRequest && (
                <div
                    style={{
                        position: 'fixed',
                        inset: 0,
                        background: 'rgba(0,0,0,0.55)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        zIndex: 9999,
                        padding: '15px'
                    }}
                    onClick={() => setShowBloodRequestDetails(false)}
                >
                    <div
                        style={{
                            background: 'white',
                            width: '100%',
                            maxWidth: '500px',
                            maxHeight: '85vh',
                            overflowY: 'auto',
                            borderRadius: '15px',
                            padding: '25px',
                            position: 'relative'
                        }}
                        onClick={(e) => e.stopPropagation()}
                    >
                        <button
                            type="button"
                            onClick={() => setShowBloodRequestDetails(false)}
                            style={{
                                position: 'absolute',
                                top: '12px',
                                right: '15px',
                                border: 'none',
                                background: 'transparent',
                                fontSize: '24px',
                                cursor: 'pointer'
                            }}
                        >
                            ×
                        </button>

                        <h2>Blood Request Details</h2>

                        <p><strong>Blood Group:</strong> {selectedBloodRequest.blood_group}</p>
                        <p><strong>Units Required:</strong> {selectedBloodRequest.units_required}</p>
                        <p><strong>Hospital:</strong> {selectedBloodRequest.hospital_name}</p>
                        <p><strong>Address:</strong> {selectedBloodRequest.address}</p>
                        <p><strong>Contact Number:</strong> {selectedBloodRequest.contact_number}</p>
                        <p><strong>Required Date:</strong> {selectedBloodRequest.required_date ? String(selectedBloodRequest.required_date).slice(0, 10) : 'Not specified'}</p>
                        <p><strong>Details:</strong> {selectedBloodRequest.details || 'No additional details'}</p>
                        <p><strong>Status:</strong> {selectedBloodRequest.status}</p>

                        {selectedBloodRequest.status === 'active' && (
                            <>
                                <button
                                    type="button"
                                    onClick={handleDonate}
                                    disabled={donating}
                                    style={{
                                        width: '100%',
                                        padding: '13px',
                                        marginTop: '15px',
                                        background: '#ed1b36',
                                        color: 'white',
                                        border: 'none',
                                        borderRadius: '8px',
                                        cursor: donating ? 'not-allowed' : 'pointer',
                                        fontSize: '16px',
                                        fontWeight: 'bold'
                                    }}
                                >
                                    {donating ? 'Submitting...' : '❤️ I Can Donate'}
                                </button>

                                {donateMessage && (
                                    <p style={{ marginTop: '10px' }}>
                                        {donateMessage}
                                    </p>
                                )}
                            </>
                        )}


                        <button
                            type="button"
                            onClick={() => setShowBloodRequestDetails(false)}
                            style={{
                                width: '100%',
                                padding: '12px',
                                marginTop: '15px',
                                background: '#dc2626',
                                color: 'white',
                                border: 'none',
                                borderRadius: '8px',
                                cursor: 'pointer'
                            }}
                        >
                            Close
                        </button>
                    </div>
                </div>
            )}


        </div>
    )
}

export default Home