
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import './BloodRequest.css'

const API_URL = 'http://localhost:5000'

function BloodRequest() {
    const navigate = useNavigate()

    const [form, setForm] = useState({
        bloodGroup: '',
        unitsRequired: '1',
        hospitalName: '',
        address: '',
        contactNumber: '',
        requiredDate: '',
        details: ''
    })

    const [location, setLocation] = useState({
        latitude: null,
        longitude: null
    })

    const [locationLoading, setLocationLoading] = useState(false)
    const [submitting, setSubmitting] = useState(false)
    const [error, setError] = useState('')
    const [message, setMessage] = useState('')

    const handleChange = (event) => {
        const { name, value } = event.target

        setForm(previous => ({
            ...previous,
            [name]: value
        }))
    }

    const detectLocation = () => {
        setError('')

        if (!navigator.geolocation) {
            setError('Geolocation is not supported by your browser.')
            return
        }

        setLocationLoading(true)

        navigator.geolocation.getCurrentPosition(
            (position) => {
                setLocation({
                    latitude: position.coords.latitude,
                    longitude: position.coords.longitude
                })

                setLocationLoading(false)
                setMessage('Location detected successfully!')
            },
            () => {
                setLocationLoading(false)
                setError('Could not detect location. Please allow GPS access.')
            },
            {
                enableHighAccuracy: true,
                timeout: 15000,
                maximumAge: 0
            }
        )
    }

    const handleSubmit = async (event) => {
        event.preventDefault()

        setError('')
        setMessage('')

        const token = localStorage.getItem('bloodsearchToken')

        if (!token) {
            navigate('/login')
            return
        }

        if (
            location.latitude === null ||
            location.longitude === null
        ) {
            setError('Please detect your current location first.')
            return
        }

        setSubmitting(true)

        try {
            const response = await fetch(
                `${API_URL}/api/blood-requests`,
                {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        Authorization: `Bearer ${token}`
                    },
                    body: JSON.stringify({
                        ...form,
                        unitsRequired: Number(form.unitsRequired),
                        latitude: location.latitude,
                        longitude: location.longitude
                    })
                }
            )

            const data = await response.json()

            if (response.status === 401) {
                navigate('/login')
                return
            }

            if (!response.ok) {
                throw new Error(
                    data.message || 'Could not submit blood request.'
                )
            }

            setMessage('Blood request submitted successfully!')

            setForm({
                bloodGroup: '',
                unitsRequired: '1',
                hospitalName: '',
                address: '',
                contactNumber: '',
                requiredDate: '',
                details: ''
            })

            setLocation({
                latitude: null,
                longitude: null
            })

        } catch (err) {
            setError(err.message || 'Something went wrong.')
        } finally {
            setSubmitting(false)
        }
    }

    return (
        <div className="blood-request-page">

            <header className="blood-request-header">
                <Link to="/" className="blood-request-brand">
                    ♥ BloodSearch
                </Link>

                <Link to="/" className="blood-request-back">
                    ← Back to Home
                </Link>
            </header>

            <main className="blood-request-container">

                <div className="blood-request-heading">
                    <span>URGENT BLOOD REQUEST</span>
                    <h1>Request Blood</h1>
                    <p>
                        Fill in the information below to request
                        blood from nearby donors.
                    </p>
                </div>

                {error && (
                    <div className="request-error">
                        {error}
                    </div>
                )}

                {message && (
                    <div className="request-success">
                        {message}
                    </div>
                )}

                <form
                    className="blood-request-form"
                    onSubmit={handleSubmit}
                >

                    <div className="request-field">
                        <label>Blood Group *</label>

                        <select
                            name="bloodGroup"
                            value={form.bloodGroup}
                            onChange={handleChange}
                            required
                        >
                            <option value="">Select Blood Group</option>

                            {[
                                'A+', 'A-', 'B+', 'B-',
                                'AB+', 'AB-', 'O+', 'O-'
                            ].map(group => (
                                <option key={group} value={group}>
                                    {group}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="request-field">
                        <label>Units Required *</label>

                        <input
                            type="number"
                            name="unitsRequired"
                            min="1"
                            max="20"
                            value={form.unitsRequired}
                            onChange={handleChange}
                            required
                        />
                    </div>

                    <div className="request-field">
                        <label>Hospital Name *</label>

                        <input
                            type="text"
                            name="hospitalName"
                            value={form.hospitalName}
                            onChange={handleChange}
                            placeholder="Enter hospital name"
                            required
                        />
                    </div>

                    <div className="request-field">
                        <label>Hospital / Request Address *</label>

                        <input
                            type="text"
                            name="address"
                            value={form.address}
                            onChange={handleChange}
                            placeholder="Enter full address"
                            required
                        />
                    </div>

                    <div className="request-field">
                        <label>Contact Number *</label>

                        <input
                            type="tel"
                            name="contactNumber"
                            value={form.contactNumber}
                            onChange={handleChange}
                            placeholder="Enter contact number"
                            required
                        />
                    </div>

                    <div className="request-field">
                        <label>Required Date *</label>

                        <input
                            type="date"
                            name="requiredDate"
                            min={new Date().toLocaleDateString('en-CA')}
                            value={form.requiredDate}
                            onChange={handleChange}
                            required
                        />
                    </div>

                    <div className="request-field request-full-width">
                        <label>Additional Details</label>

                        <textarea
                            name="details"
                            value={form.details}
                            onChange={handleChange}
                            placeholder="Write any additional information..."
                            rows="4"
                        />
                    </div>

                    <div className="request-location request-full-width">
                        <h3>Request Location</h3>

                        <p>
                            Detect your current GPS location
                            near the hospital or patient.
                        </p>

                        <button
                            type="button"
                            onClick={detectLocation}
                            disabled={locationLoading}
                            className="detect-location-btn"
                        >
                            {locationLoading
                                ? 'Detecting Location...'
                                : '📍 Detect My Location'}
                        </button>

                        {location.latitude !== null && (
                            <p className="location-success">
                                ✓ Location detected successfully.
                            </p>
                        )}
                    </div>

                    <div className="request-full-width">
                        <button
                            type="submit"
                            className="submit-request-btn"
                            disabled={submitting}
                        >
                            {submitting
                                ? 'Submitting Request...'
                                : 'Submit Blood Request'}
                        </button>
                    </div>

                </form>

                <p className="request-footer-note">
                    Please provide accurate information.
                    Blood availability must be confirmed before donation.
                </p>

            </main>
        </div>
    )
}

export default BloodRequest
