import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import './Profile.css'

const API_URL = 'http://localhost:5000'

const initialForm = {
    fullName: '',
    email: '',
    phone: '',
    isDonor: false,

    donor: {
        bloodGroup: '',
        dateOfBirth: '',
        gender: '',
        address: '',
        weight: '',
        lastDonationDate: '',
        availableToDonate: false,
        isVerified: false,
        latitude: '',
        longitude: ''
    }
}

function Profile() {
    const navigate = useNavigate()

    const [form, setForm] = useState(initialForm)
    const [loading, setLoading] = useState(true)
    const [saving, setSaving] = useState(false)
    const [error, setError] = useState('')
    const [message, setMessage] = useState('')
    const [editingDonor, setEditingDonor] = useState(false)
    const [savingDonor, setSavingDonor] = useState(false)
    const [originalDonor, setOriginalDonor] = useState(null)

    // Load the logged-in user's profile
    useEffect(() => {
        const loadProfile = async () => {
            const token = localStorage.getItem('bloodsearchToken')

            if (!token) {
                navigate('/login', { replace: true })
                return
            }

            try {
                const response = await fetch(`${API_URL}/api/profile`, {
                    method: 'GET',
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                })

                const data = await response.json()

                if (response.status === 401) {
                    localStorage.removeItem('bloodsearchToken')
                    localStorage.removeItem('bloodsearchUser')
                    navigate('/login', { replace: true })
                    return
                }

                if (!response.ok) {
                    throw new Error(data.message || 'Could not load your profile.')
                }

                const user = data.user

                setForm({
                    fullName: user.fullName ?? '',
                    email: user.email ?? '',
                    phone: user.phone ?? '',
                    isDonor: Boolean(user.isDonor),

                    donor: {
                        bloodGroup: user.donor?.bloodGroup ?? '',
                        dateOfBirth: user.donor?.dateOfBirth
                            ? String(user.donor.dateOfBirth).slice(0, 10)
                            : '',
                        gender: user.donor?.gender ?? '',
                        address: user.donor?.address ?? '',
                        weight: user.donor?.weight ?? '',
                        lastDonationDate: user.donor?.lastDonationDate
                            ? String(user.donor.lastDonationDate).slice(0, 10)
                            : '',
                        availableToDonate: Boolean(user.donor?.availableToDonate),
                        isVerified: Boolean(user.donor?.isVerified),
                        latitude: user.donor?.latitude ?? '',
                        longitude: user.donor?.longitude ?? ''
                    }
                })
            } catch (err) {
                setError(err.message || 'Something went wrong.')
            } finally {
                setLoading(false)
            }
        }

        loadProfile()
    }, [navigate])

    // Update form fields
    const handleChange = (event) => {
        const { name, value, type, checked } = event.target

        setForm((previous) => ({
            ...previous,
            [name]: type === 'checkbox' ? checked : value
        }))
    }
    const handleDonorChange = (event) => {
        const { name, value, type, checked } = event.target

        setForm(previous => ({
            ...previous,
            donor: {
                ...previous.donor,
                [name]: type === 'checkbox' ? checked : value
            }
        }))
    }

    // Save profile changes
    // Save basic user profile
    const handleSubmit = async (event) => {
        event.preventDefault()

        setError('')
        setMessage('')

        const token = localStorage.getItem('bloodsearchToken')

        if (!token) {
            navigate('/login', { replace: true })
            return
        }

        if (!form.fullName.trim()) {
            setError('Please enter your full name.')
            return
        }

        if (!form.email.trim()) {
            setError('Please enter your email address.')
            return
        }

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
            setError('Please enter a valid email address.')
            return
        }

        if (!form.phone.trim()) {
            setError('Please enter your phone number.')
            return
        }

        const payload = {
            fullName: form.fullName.trim(),
            email: form.email.trim(),
            phone: form.phone.trim()
        }

        setSaving(true)

        try {
            const response = await fetch(`${API_URL}/api/profile`, {
                method: 'PUT',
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
                throw new Error(data.message || 'Could not update your profile.')
            }

            const oldUser = JSON.parse(
                localStorage.getItem('bloodsearchUser') || '{}'
            )

            const updatedUser = {
                ...oldUser,
                id: data.user?.id ?? oldUser.id,
                fullName: data.user?.fullName ?? payload.fullName,
                email: data.user?.email ?? payload.email,
                phone: data.user?.phone ?? payload.phone
            }

            localStorage.setItem(
                'bloodsearchUser',
                JSON.stringify(updatedUser)
            )

            setForm(previous => ({
                ...previous,
                fullName: updatedUser.fullName,
                email: updatedUser.email,
                phone: updatedUser.phone
            }))

            setMessage('Profile updated successfully!')

        } catch (err) {
            setError(err.message || 'Something went wrong. Please try again.')
        } finally {
            setSaving(false)
        }
    }
    const handleDonorSubmit = async (event) => {
        event.preventDefault()

        setError('')
        setMessage('')

        const token = localStorage.getItem('bloodsearchToken')

        if (!token) {
            navigate('/login')
            return
        }

        setSavingDonor(true)

        try {
            const response = await fetch(
                `${API_URL}/api/profile/donor`,
                {
                    method: 'PUT',
                    headers: {
                        'Content-Type': 'application/json',
                        Authorization: `Bearer ${token}`
                    },
                    body: JSON.stringify(form.donor)
                }
            )

            const data = await response.json()

            if (!response.ok) {
                throw new Error(data.message || 'Could not update donor information.')
            }
            setOriginalDonor({ ...form.donor })
            setEditingDonor(false)
            setMessage('Donor information updated successfully!')

        } catch (err) {
            setError(err.message)
        } finally {
            setSavingDonor(false)
        }
    }

    if (loading) {
        return (
            <div className="profile-loading">
                <div className="profile-spinner"></div>
                <p>Loading your profile...</p>
            </div>
        )
    }

    return (
        <div className="profile-page">
            <header className="profile-header">
                <Link to="/" className="profile-brand">
                    <span className="profile-brand-icon">♥</span>
                    BloodSearch
                </Link>

                <Link to="/" className="profile-back-btn">
                    ← Back to Home
                </Link>
            </header>

            <main className="profile-container">
                <section className="profile-heading">
                    <div>
                        <p className="profile-eyebrow">YOUR ACCOUNT</p>
                        <h1>My Profile</h1>
                        <p className="profile-subtitle">
                            View and update your personal information.
                        </p>
                    </div>

                    <div className="profile-avatar">
                        {form.fullName.trim()
                            ? form.fullName.trim().charAt(0).toUpperCase()
                            : 'U'}
                    </div>
                </section>

                {error && (
                    <div className="profile-alert profile-alert-error" role="alert">
                        {error}
                    </div>
                )}

                {message && (
                    <div
                        className="profile-alert profile-alert-success"
                        role="status"
                    >
                        {message}
                    </div>
                )}

                <form className="profile-card" onSubmit={handleSubmit}>

                    <div className="profile-card-heading">
                        <div>
                            <h2>Personal Information</h2>
                            <p>Keep your personal information up to date.</p>
                        </div>

                        <span className="profile-required-note">
                            * Required fields
                        </span>
                    </div>

                    <div className="profile-form-grid">

                        <div className="profile-field">
                            <label htmlFor="fullName">Full Name *</label>
                            <input
                                id="fullName"
                                name="fullName"
                                type="text"
                                value={form.fullName}
                                onChange={handleChange}
                                placeholder="Enter your full name"
                                required
                            />
                        </div>

                        <div className="profile-field">
                            <label htmlFor="email">Email Address *</label>
                            <input
                                id="email"
                                name="email"
                                type="email"
                                value={form.email}
                                onChange={handleChange}
                                placeholder="Enter your email"
                                required
                            />
                        </div>

                        <div className="profile-field">
                            <label htmlFor="phone">Phone Number *</label>
                            <input
                                id="phone"
                                name="phone"
                                type="tel"
                                value={form.phone}
                                onChange={handleChange}
                                placeholder="Enter your phone number"
                                required
                            />
                        </div>

                    </div>

                    <div className="profile-form-actions">

                        <Link to="/" className="profile-cancel-btn">
                            Cancel
                        </Link>

                        <button
                            type="submit"
                            className="profile-save-btn"
                            disabled={saving}
                        >
                            {saving ? 'Saving Changes...' : 'Save Changes'}
                        </button>

                    </div>

                </form>

                {/* Donor Information Section */}

                {form.isDonor && (
                    <form className="profile-card" onSubmit={handleDonorSubmit}>


                        <div className="profile-card-heading">
                            <div>
                                <h2>Donor Information</h2>
                                <p>Your registered blood donor information.</p>

                                {form.donor.isVerified && (
                                    <span
                                        style={{
                                            display: 'inline-block',
                                            marginTop: '10px',
                                            padding: '6px 12px',
                                            borderRadius: '20px',
                                            backgroundColor: '#dcfce7',
                                            color: '#15803d',
                                            fontSize: '13px',
                                            fontWeight: 'bold'
                                        }}
                                    >
                                        ✓ Verified Donor
                                    </span>
                                )}
                            </div>

                            <span className="profile-required-note">
                                Registered Donor
                            </span>
                        </div>


                        <div className="profile-form-grid">

                            <div className="profile-field">
                                <label>Blood Group</label>
                                <select
                                    name="bloodGroup"
                                    value={form.donor.bloodGroup}
                                    onChange={handleDonorChange}
                                    disabled={!editingDonor}
                                >
                                    <option value="">Select Blood Group</option>
                                    {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map(group => (
                                        <option key={group} value={group}>{group}</option>
                                    ))}
                                </select>
                            </div>

                            <div className="profile-field">
                                <label>Date of Birth</label>
                                <input
                                    type="date"
                                    name="dateOfBirth"
                                    value={form.donor.dateOfBirth}
                                    onChange={handleDonorChange}
                                    disabled={!editingDonor}
                                />
                            </div>

                            <div className="profile-field">
                                <label>Gender</label>
                                <select
                                    name="gender"
                                    value={form.donor.gender}
                                    onChange={handleDonorChange}
                                    disabled={!editingDonor}
                                >
                                    <option value="">Select Gender</option>
                                    <option value="Male">Male</option>
                                    <option value="Female">Female</option>
                                    <option value="Other">Other</option>
                                </select>
                            </div>

                            <div className="profile-field">
                                <label>Address</label>
                                <input
                                    name="address"
                                    value={form.donor.address}
                                    onChange={handleDonorChange}
                                    disabled={!editingDonor}
                                />
                            </div>

                            <div className="profile-field">
                                <label>Weight (KG)</label>
                                <input
                                    type="number"
                                    name="weight"
                                    value={form.donor.weight ?? ''}
                                    onChange={handleDonorChange}
                                    disabled={!editingDonor}
                                />
                            </div>

                            <div className="profile-field">
                                <label>Last Donation Date</label>
                                <input
                                    type="date"
                                    name="lastDonationDate"
                                    value={form.donor.lastDonationDate || ''}
                                    onChange={handleDonorChange}
                                    disabled={!editingDonor}
                                />
                            </div>

                            <div className="profile-field">
                                <label>Available to Donate</label>
                                <select
                                    name="availableToDonate"
                                    value={form.donor.availableToDonate ? 'true' : 'false'}
                                    onChange={(e) => handleDonorChange({
                                        target: {
                                            name: 'availableToDonate',
                                            value: e.target.value === 'true',
                                            type: 'checkbox',
                                            checked: e.target.value === 'true'
                                        }
                                    })}
                                    disabled={!editingDonor}
                                >
                                    <option value="true">Yes</option>
                                    <option value="false">No</option>
                                </select>
                            </div>

                            <div className="profile-field">
                                <label>Latitude</label>
                                <input
                                    type="number"
                                    step="any"
                                    name="latitude"
                                    value={form.donor.latitude ?? ''}
                                    onChange={handleDonorChange}
                                    disabled={!editingDonor}
                                />
                            </div>

                            <div className="profile-field">
                                <label>Longitude</label>
                                <input
                                    type="number"
                                    step="any"
                                    name="longitude"
                                    value={form.donor.longitude ?? ''}
                                    onChange={handleDonorChange}
                                    disabled={!editingDonor}
                                />
                            </div>

                        </div>

                        <div className="profile-form-actions">

                            {!editingDonor ? (
                                <button
                                    type="button"
                                    className="profile-save-btn"
                                    onClick={() => {
                                        setOriginalDonor({ ...form.donor })
                                        setEditingDonor(true)
                                    }}
                                >
                                    Edit Donor Information
                                </button>
                            ) : (
                                <>
                                    <button
                                        type="button"
                                        className="profile-cancel-btn"
                                        onClick={() => {
                                            setForm(previous => ({
                                                ...previous,
                                                donor: { ...originalDonor }
                                            }))
                                            setEditingDonor(false)
                                            setError('')
                                        }}
                                    >
                                        Cancel
                                    </button>

                                    <button
                                        type="submit"
                                        className="profile-save-btn"
                                        disabled={savingDonor}
                                    >
                                        {savingDonor ? 'Saving...' : 'Save Changes'}
                                    </button>
                                </>
                            )}

                        </div>

                    </form>
                )}


                {/* Blood Donor Interest Section */}
                {!form.isDonor && (
                    <div className="profile-card profile-donor-interest">

                        <div className="profile-card-heading">
                            <div>
                                <h2>Become a Blood Donor</h2>
                                <p>
                                    Your decision could help save someone's life.
                                </p>
                            </div>
                        </div>

                        <div className="profile-donation-section">
                            <h3>Are you interested in donating blood?</h3>

                            <p>
                                Register as a donor and help people find blood
                                donors near them.
                            </p>

                            <div className="profile-form-actions">

                                <button
                                    type="button"
                                    className="profile-save-btn"
                                    onClick={() => navigate('/donor-registration')}
                                >
                                    Yes, I Want to Donate
                                </button>

                                <Link
                                    to="/"
                                    className="profile-cancel-btn"
                                >
                                    No, Maybe Later
                                </Link>

                            </div>
                        </div>

                    </div>
                )}

                <p className="profile-footer-note">
                    Please keep your contact details updated so people can reach you
                    when needed.
                </p>
            </main>
        </div>
    )
}

export default Profile