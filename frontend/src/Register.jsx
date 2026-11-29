import { useState } from 'react'
import { Link } from 'react-router-dom'
import { MapContainer, TileLayer, Marker, useMapEvents } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import './Auth.css'
import markerIcon from 'leaflet/dist/images/marker-icon.png'
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png'
import markerShadow from 'leaflet/dist/images/marker-shadow.png'

const donorMarkerIcon = L.icon({
    iconUrl: markerIcon,
    iconRetinaUrl: markerIcon2x,
    shadowUrl: markerShadow,
    iconSize: [25, 41],
    iconAnchor: [12, 41],
})

L.Marker.prototype.options.icon = donorMarkerIcon
function LocationPicker({ position, onLocationSelect }) {
    useMapEvents({
        click(event) {
            onLocationSelect({
                latitude: event.latlng.lat,
                longitude: event.latlng.lng,
            })
        },
    })

    return position ? <Marker position={position} /> : null
}


function Register() {
    const [formData, setFormData] = useState({
        fullName: '',
        email: '',
        phone: '',
        password: '',
        confirmPassword: '',
        agreeToTerms: false,
    })


    const [message, setMessage] = useState('')
    const [error, setError] = useState('')
    const [location, setLocation] = useState({
        latitude: null,
        longitude: null,
    })

    const [locationMessage, setLocationMessage] = useState('')
    const [isGettingLocation, setIsGettingLocation] = useState(false)

    const handleChange = (event) => {
        const { name, value, type, checked } = event.target

        setFormData((previousData) => ({
            ...previousData,
            [name]: type === 'checkbox' ? checked : value,
        }))
    }
    const handleGetCurrentLocation = () => {
        setError('')
        setLocationMessage('')

        if (!navigator.geolocation) {
            setError('Your browser does not support location detection.')
            return
        }

        setIsGettingLocation(true)

        navigator.geolocation.getCurrentPosition(
            (position) => {
                setLocation({
                    latitude: position.coords.latitude,
                    longitude: position.coords.longitude,
                })

                setLocationMessage('Current location captured successfully.')
                setIsGettingLocation(false)
            },
            (error) => {
                console.error('Location error:', error)

                setError(
                    'Could not get your location. Please allow location access or select your location on the map.'
                )

                setIsGettingLocation(false)
            },
            {
                enableHighAccuracy: true,
                timeout: 15000,
                maximumAge: 0,
            }
        )
    }

    // Updated handleSubmit function

    const handleSubmit = async (event) => {
        event.preventDefault()

        setMessage('')
        setError('')

        // Check password match
        if (formData.password !== formData.confirmPassword) {
            setError('Passwords do not match.')
            return
        }

        // Check password length
        if (formData.password.length < 8) {
            setError('Password must contain at least 8 characters.')
            return
        }

        // Check terms and conditions
        if (!formData.agreeToTerms) {
            setError('Please agree to the terms before registering.')
            return
        }

        try {
            const response = await fetch('http://localhost:5000/api/register', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    fullName: formData.fullName,
                    email: formData.email,
                    phone: formData.phone,
                    password: formData.password,
                }),
            })

            const data = await response.json()

            if (!response.ok) {
                setError(data.message || 'Registration failed. Please try again.')
                return
            }

            setMessage('Registration successful! Your account has been created.')

            // Reset form
            setFormData({
                fullName: '',
                email: '',
                phone: '',
                password: '',
                confirmPassword: '',
                agreeToTerms: false,
            })

        } catch (error) {
            console.error('Registration error:', error)

            setError(
                'Could not connect to the server. Please make sure the backend is running.'
            )
        }
    }


    return (
        <div className="auth-page">
            <header className="auth-navbar">
                <Link to="/" className="auth-logo">
                    <span>♥</span> Blood<span>Search</span>
                </Link>

                <Link to="/" className="back-home">
                    ← Back to Home
                </Link>
            </header>

            <main className="auth-container">
                <section className="auth-card register-card">
                    <div className="auth-heading">
                        <div className="auth-heart">♥</div>

                        <p className="auth-label">
                            JOIN BLOODSEARCH COMMUNITY
                        </p>

                        <h1>Create Your Account</h1>

                        <p>
                            Register to find blood donors and help save lives.
                        </p>
                    </div>

                    {error && (
                        <div className="auth-error" role="alert">
                            {error}
                        </div>
                    )}

                    {message && (
                        <div className="auth-success" role="status">
                            {message}
                        </div>
                    )}

                    <form className="auth-form" onSubmit={handleSubmit}>
                        <h2>Personal Information</h2>

                        <div className="form-grid">
                            <label className="form-field">
                                Full Name *
                                <input
                                    type="text"
                                    name="fullName"
                                    placeholder="Enter your full name"
                                    value={formData.fullName}
                                    onChange={handleChange}
                                    autoComplete="name"
                                    required
                                />
                            </label>

                            <label className="form-field">
                                Email Address *
                                <input
                                    type="email"
                                    name="email"
                                    placeholder="example@email.com"
                                    value={formData.email}
                                    onChange={handleChange}
                                    autoComplete="email"
                                    required
                                />
                            </label>

                            <label className="form-field">
                                Phone Number *
                                <input
                                    type="tel"
                                    name="phone"
                                    placeholder="01XXXXXXXXX"
                                    value={formData.phone}
                                    onChange={handleChange}
                                    autoComplete="tel"
                                    required
                                />
                            </label>
                        </div>

                        <h2 className="form-section-title">
                            Account Security
                        </h2>

                        <div className="form-grid">
                            <label className="form-field">
                                Password *
                                <input
                                    type="password"
                                    name="password"
                                    placeholder="At least 8 characters"
                                    value={formData.password}
                                    onChange={handleChange}
                                    autoComplete="new-password"
                                    minLength={8}
                                    required
                                />
                            </label>

                            <label className="form-field">
                                Confirm Password *
                                <input
                                    type="password"
                                    name="confirmPassword"
                                    placeholder="Re-enter your password"
                                    value={formData.confirmPassword}
                                    onChange={handleChange}
                                    autoComplete="new-password"
                                    minLength={8}
                                    required
                                />
                            </label>
                        </div>

                        <label className="terms-label">
                            <input
                                type="checkbox"
                                name="agreeToTerms"
                                checked={formData.agreeToTerms}
                                onChange={handleChange}
                                required
                            />

                            <span>
                                I agree to the terms and privacy policy.
                            </span>
                        </label>

                        <button type="submit" className="auth-submit">
                            Create Account →
                        </button>
                    </form>

                    <p className="auth-switch">
                        Already have an account? <Link to="/login">Login</Link>
                    </p>

                    <p className="auth-disclaimer">
                        Already registered? Login anytime to find blood donors.
                        You can choose to become a donor later from your profile.
                    </p>
                </section>
            </main>

            <footer className="auth-footer">
                © {new Date().getFullYear()} BloodSearch · Connecting hearts, saving lives.
            </footer>
        </div>
    )
}

export default Register