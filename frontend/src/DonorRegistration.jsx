import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import './DonorRegistration.css'

const API_URL = 'http://localhost:5000'

function DonorRegistration() {
    const navigate = useNavigate()

    const [form, setForm] = useState({
        bloodGroup: '',
        dateOfBirth: '',
        gender: '',
        address: '',
        weight: '',
        lastDonationDate: '',
        availableToDonate: true,
        latitude: '',
        longitude: ''
    })

    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')
    const [message, setMessage] = useState('')

    const handleChange = (event) => {
        const { name, value, type, checked } = event.target

        setForm(previous => ({
            ...previous,
            [name]: type === 'checkbox' ? checked : value
        }))
    }

    const getCurrentLocation = () => {
        setError('')

        if (!navigator.geolocation) {
            setError('Geolocation is not supported by your browser.')
            return
        }

        navigator.geolocation.getCurrentPosition(
            (position) => {
                setForm(previous => ({
                    ...previous,
                    latitude: String(position.coords.latitude),
                    longitude: String(position.coords.longitude)
                }))
            },
            () => {
                setError('Could not get your location. Please allow location access.')
            },
            {
                enableHighAccuracy: true,
                timeout: 10000
            }
        )
    }

    const handleSubmit = async (event) => {
        event.preventDefault()
        setError('')
        setMessage('')

        const token = localStorage.getItem('bloodsearchToken')

        if (!token) {
            navigate('/login', { replace: true })
            return
        }

        if (
            !form.bloodGroup ||
            !form.dateOfBirth ||
            !form.gender ||
            !form.address.trim()
        ) {
            setError('Please complete all required donor information.')
            return
        }

        if (
            form.weight !== '' &&
            (!Number.isFinite(Number(form.weight)) ||
                Number(form.weight) <= 0)
        ) {
            setError('Please enter a valid weight.')
            return
        }

        const hasLatitude = form.latitude.trim() !== ''
        const hasLongitude = form.longitude.trim() !== ''

        if (hasLatitude !== hasLongitude) {
            setError('Please provide both latitude and longitude.')
            return
        }

        if (hasLatitude) {
            const lat = Number(form.latitude)
            const lng = Number(form.longitude)

            if (
                !Number.isFinite(lat) ||
                !Number.isFinite(lng) ||
                lat < -90 || lat > 90 ||
                lng < -180 || lng > 180
            ) {
                setError('Please enter valid location coordinates.')
                return
            }
        }

        const payload = {
            bloodGroup: form.bloodGroup,
            dateOfBirth: form.dateOfBirth,
            gender: form.gender,
            address: form.address.trim(),
            weight: form.weight === '' ? null : Number(form.weight),
            lastDonationDate: form.lastDonationDate || null,
            availableToDonate: form.availableToDonate,
            latitude: hasLatitude ? Number(form.latitude) : null,
            longitude: hasLongitude ? Number(form.longitude) : null
        }

        setLoading(true)

        try {
            const response = await fetch(`${API_URL}/api/donors/register`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify(payload)
            })

            const data = await response.json()

            if (response.status === 401) {
                localStorage.removeItem('bloodsearchToken')
                localStorage.removeItem('bloodsearchUser')
                navigate('/login', { replace: true })
                return
            }

            if (!response.ok) {
                throw new Error(
                    data.message || 'Donor registration failed.'
                )
            }

            setMessage('Donor registration successful!')

            setTimeout(() => {
                navigate('/profile')
            }, 1200)

        } catch (err) {
            setError(err.message || 'Something went wrong.')
        } finally {
            setLoading(false)
        }
    }

    return (
        <div className="donor-registration-page">

            <header className="donor-registration-header">
                <Link to="/" className="donor-registration-brand">
                    <span>♥</span> BloodSearch
                </Link>

                <Link to="/profile" className="donor-back-btn">
                    ← Back to Profile
                </Link>
            </header>

            <main className="donor-registration-container">

                <div className="donor-registration-heading">
                    <p className="donor-eyebrow">JOIN OUR DONOR COMMUNITY</p>
                    <h1>Donor Registration</h1>
                    <p>
                        Complete your donor information and help save lives.
                    </p>
                </div>

                {error && (
                    <div className="donor-alert donor-alert-error">
                        {error}
                    </div>
                )}

                {message && (
                    <div className="donor-alert donor-alert-success">
                        {message}
                    </div>
                )}

                <form
                    className="donor-registration-card"
                    onSubmit={handleSubmit}
                >

                    <h2>Donor Information</h2>
                    <p className="donor-form-description">
                        Please provide accurate information.
                    </p>

                    <div className="donor-form-grid">

                        <div className="donor-field">
                            <label>Blood Group *</label>
                            <select
                                name="bloodGroup"
                                value={form.bloodGroup}
                                onChange={handleChange}
                                required
                            >
                                <option value="">Select blood group</option>
                                {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map(group => (
                                    <option key={group} value={group}>
                                        {group}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="donor-field">
                            <label>Date of Birth *</label>
                            <input
                                type="date"
                                name="dateOfBirth"
                                value={form.dateOfBirth}
                                onChange={handleChange}
                                required
                            />
                        </div>

                        <div className="donor-field">
                            <label>Gender *</label>
                            <select
                                name="gender"
                                value={form.gender}
                                onChange={handleChange}
                                required
                            >
                                <option value="">Select gender</option>
                                <option value="Male">Male</option>
                                <option value="Female">Female</option>
                                <option value="Other">Other</option>
                            </select>
                        </div>

                        <div className="donor-field">
                            <label>Weight (kg)</label>
                            <input
                                type="number"
                                name="weight"
                                min="1"
                                step="0.1"
                                value={form.weight}
                                onChange={handleChange}
                                placeholder="Enter your weight"
                            />
                        </div>

                        <div className="donor-field">
                            <label>Last Donation Date</label>
                            <input
                                type="date"
                                name="lastDonationDate"
                                value={form.lastDonationDate}
                                onChange={handleChange}
                            />
                        </div>

                        <div className="donor-field donor-field-full">
                            <label>Full Address *</label>
                            <textarea
                                name="address"
                                value={form.address}
                                onChange={handleChange}
                                placeholder="Enter your complete address"
                                rows="3"
                                required
                            />
                        </div>

                    </div>

                    <div className="donor-location-section">
                        <h3>Location Information</h3>
                        <p>
                            Your location helps people find nearby donors.
                        </p>

                        <button
                            type="button"
                            className="donor-location-btn"
                            onClick={getCurrentLocation}
                        >
                            Get My Current Location
                        </button>

                        <div className="donor-form-grid">

                            <div className="donor-field">
                                <label>Latitude</label>
                                <input
                                    type="number"
                                    name="latitude"
                                    step="any"
                                    value={form.latitude}
                                    onChange={handleChange}
                                    placeholder="e.g. 23.8103"
                                />
                            </div>

                            <div className="donor-field">
                                <label>Longitude</label>
                                <input
                                    type="number"
                                    name="longitude"
                                    step="any"
                                    value={form.longitude}
                                    onChange={handleChange}
                                    placeholder="e.g. 90.4125"
                                />
                            </div>

                        </div>
                    </div>

                    <label className="donor-availability">
                        <input
                            type="checkbox"
                            name="availableToDonate"
                            checked={form.availableToDonate}
                            onChange={handleChange}
                        />
                        <span>
                            <strong>Available to donate blood</strong>
                            <small>
                                Let people know whether you are currently
                                available to donate.
                            </small>
                        </span>
                    </label>

                    <div className="donor-form-actions">
                        <Link to="/profile" className="donor-cancel-btn">
                            Cancel
                        </Link>

                        <button
                            type="submit"
                            className="donor-submit-btn"
                            disabled={loading}
                        >
                            {loading
                                ? 'Submitting...'
                                : 'Complete Donor Registration'}
                        </button>
                    </div>

                </form>

            </main>
        </div>
    )
}

export default DonorRegistration
