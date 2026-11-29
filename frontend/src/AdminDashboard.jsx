// src/AdminDashboard.jsx

import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
    Activity,
    Users,
    Droplet,
    UserCheck,
    LayoutDashboard,
    LogOut,
    RefreshCw,
    ShieldCheck,
    AlertCircle,
    Menu,
    X,
} from 'lucide-react'

const API_BASE_URL =
    import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000'

function AdminDashboard() {
    const navigate = useNavigate()

    const [admin, setAdmin] = useState(null)
    const [statistics, setStatistics] = useState(null)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')
    const [sidebarOpen, setSidebarOpen] = useState(false)
    const [users, setUsers] = useState([])
    const [searchTerm, setSearchTerm] = useState('')
    const [selectedUser, setSelectedUser] = useState(null)
    const [editingUser, setEditingUser] = useState(false)
    const [userForm, setUserForm] = useState({
        full_name: '',
        email: '',
        phone: '',
        blood_group: '',
        gender: '',
        date_of_birth: '',
        address: '',
        weight: '',
        last_donation_date: '',
        available_to_donate: true,
    })
    const [selectedDonor, setSelectedDonor] = useState(null)
    const [editingDonor, setEditingDonor] = useState(false)
    const [donorForm, setDonorForm] = useState({
        full_name: '',
        email: '',
        phone: '',
        blood_group: '',
        gender: '',
        address: '',
        weight: '',
        last_donation_date: '',
        available_to_donate: true,
    })
    const [donors, setDonors] = useState([])

    const toggleDonorVerification = async (donor) => {
        const token = localStorage.getItem('adminToken')
        const newStatus = !Boolean(donor.is_verified)

        try {
            const response = await fetch(
                `${API_BASE_URL}/api/admin/donors/${donor.donor_id}/verification`,
                {
                    method: 'PATCH',
                    headers: {
                        'Content-Type': 'application/json',
                        Authorization: `Bearer ${token}`,
                    },
                    body: JSON.stringify({
                        isVerified: newStatus,
                    }),
                }
            )

            const data = await response.json()

            if (response.status === 401 || response.status === 403) {
                logout()
                return
            }

            if (!response.ok) {
                throw new Error(data.message || 'Verification update failed.')
            }

            await loadDonors()
            alert(data.message)

        } catch (err) {
            alert(err.message || 'Something went wrong.')
        }
    }

    const [donorsLoading, setDonorsLoading] = useState(false)
    const [donorsError, setDonorsError] = useState('')
    const [donorSearch, setDonorSearch] = useState('')
    const [usersLoading, setUsersLoading] = useState(false)
    const [usersError, setUsersError] = useState('')
    const [activeSection, setActiveSection] = useState('dashboard')

    const logout = useCallback(() => {
        localStorage.removeItem('adminToken')
        localStorage.removeItem('adminUser')
        setAdmin(null)
        navigate('/admin/login', { replace: true })
    }, [navigate])

    const loadDashboard = useCallback(async () => {
        const token = localStorage.getItem('adminToken')
        const savedAdmin = localStorage.getItem('adminUser')

        if (!token || !savedAdmin) {
            logout()
            return
        }

        try {
            const parsedAdmin = JSON.parse(savedAdmin)

            if (parsedAdmin.role !== 'admin') {
                logout()
                return
            }

            setAdmin(parsedAdmin)
            setError('')
            setLoading(true)

            const response = await fetch(
                `${API_BASE_URL}/api/admin/dashboard`,
                {
                    method: 'GET',
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            )

            const data = await response.json()

            if (response.status === 401 || response.status === 403) {
                logout()
                return
            }

            if (!response.ok) {
                throw new Error(data.message || 'Could not load dashboard data.')
            }

            setStatistics(data.statistics)
        } catch (err) {
            if (err instanceof SyntaxError) {
                logout()
                return
            }

            setError(
                err.message === 'Failed to fetch'
                    ? 'Cannot connect to the backend. Check whether your server is running.'
                    : err.message || 'Something went wrong.'
            )
        } finally {
            setLoading(false)
        }
    }, [logout])
    const loadUsers = useCallback(async () => {
        const token = localStorage.getItem('adminToken')

        if (!token) {
            logout()
            return
        }

        try {
            setUsersLoading(true)
            setUsersError('')

            const response = await fetch(
                `${API_BASE_URL}/api/admin/users`,
                {
                    method: 'GET',
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            )

            const data = await response.json()

            if (response.status === 401 || response.status === 403) {
                logout()
                return
            }

            if (!response.ok) {
                throw new Error(data.message || 'Could not load users.')
            }

            setUsers(data.users || [])

        } catch (err) {
            setUsersError(
                err.message === 'Failed to fetch'
                    ? 'Cannot connect to backend.'
                    : err.message
            )
        } finally {
            setUsersLoading(false)
        }
    }, [logout])
    const deleteUser = async (userId) => {
        const confirmed = window.confirm(
            'Are you sure you want to delete this user? This action cannot be undone.'
        )

        if (!confirmed) return

        const token = localStorage.getItem('adminToken')

        try {
            const response = await fetch(
                `${API_BASE_URL}/api/admin/users/${userId}`,
                {
                    method: 'DELETE',
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            )

            const data = await response.json()

            if (response.status === 401 || response.status === 403) {
                logout()
                return
            }

            if (!response.ok) {
                throw new Error(data.message || 'Could not delete user.')
            }

            setUsers((previousUsers) =>
                previousUsers.filter((user) => user.id !== userId)
            )

            setSelectedUser(null)

            alert('User deleted successfully!')

        } catch (err) {
            alert(err.message || 'Something went wrong.')
        }
    }
    const loadDonors = useCallback(async () => {
        const token = localStorage.getItem('adminToken')

        if (!token) {
            logout()
            return
        }

        try {
            setDonorsLoading(true)
            setDonorsError('')

            const response = await fetch(
                `${API_BASE_URL}/api/admin/donors`,
                {
                    method: 'GET',
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            )

            const data = await response.json()

            if (response.status === 401 || response.status === 403) {
                logout()
                return
            }

            if (!response.ok) {
                throw new Error(data.message || 'Could not load donors.')
            }

            setDonors(data.donors || [])

        } catch (err) {
            setDonorsError(err.message || 'Something went wrong.')
        } finally {
            setDonorsLoading(false)
        }
    }, [logout])

    const openEditDonor = (donor) => {
        setDonorForm({
            full_name: donor.full_name || '',
            email: donor.email || '',
            phone: donor.phone || '',
            blood_group: donor.blood_group || '',
            gender: donor.gender || '',
            address: donor.address || '',
            weight: donor.weight || '',
            last_donation_date: donor.last_donation_date
                ? new Date(donor.last_donation_date).toISOString().split('T')[0]
                : '',
            available_to_donate: Boolean(donor.available_to_donate),
        })

        setSelectedDonor(donor)
        setEditingDonor(true)
    }

    const handleDonorUpdate = async (e) => {
        e.preventDefault()

        const token = localStorage.getItem('adminToken')

        try {
            const response = await fetch(
                `${API_BASE_URL}/api/admin/donors/${selectedDonor.id}`,
                {
                    method: 'PUT',
                    headers: {
                        'Content-Type': 'application/json',
                        Authorization: `Bearer ${token}`,
                    },
                    body: JSON.stringify(donorForm),
                }
            )

            const data = await response.json()

            if (response.status === 401 || response.status === 403) {
                logout()
                return
            }

            if (!response.ok) {
                throw new Error(data.message || 'Could not update donor.')
            }

            await loadDonors()
            setSelectedDonor(null)
            setEditingDonor(false)

            alert('Donor updated successfully!')
        } catch (err) {
            alert(err.message || 'Something went wrong.')
        }
    }

    const filteredDonors = donors.filter((donor) => {
        const search = donorSearch.toLowerCase()

        return (
            donor.full_name?.toLowerCase().includes(search) ||
            donor.email?.toLowerCase().includes(search) ||
            donor.phone?.includes(search) ||
            donor.blood_group?.toLowerCase().includes(search)
        )
    })

    const openEditUser = (user) => {
        setUserForm({
            full_name: user.full_name || '',
            email: user.email || '',
            phone: user.phone || '',
            blood_group: user.blood_group || '',
            gender: user.gender || '',
            date_of_birth: user.date_of_birth
                ? new Date(user.date_of_birth).toISOString().split('T')[0]
                : '',
            address: user.address || '',
            weight: user.weight || '',
            last_donation_date: user.last_donation_date
                ? new Date(user.last_donation_date).toISOString().split('T')[0]
                : '',
            available_to_donate: Boolean(user.available_to_donate),
        })

        setSelectedUser(user)
        setEditingUser(true)
    }

    const handleUserUpdate = async (e) => {
        e.preventDefault()

        const token = localStorage.getItem('adminToken')

        try {
            const response = await fetch(
                `${API_BASE_URL}/api/admin/users/${selectedUser.id}`,
                {
                    method: 'PUT',
                    headers: {
                        'Content-Type': 'application/json',
                        Authorization: `Bearer ${token}`,
                    },
                    body: JSON.stringify(userForm),
                }
            )

            const data = await response.json()

            if (response.status === 401 || response.status === 403) {
                logout()
                return
            }

            if (!response.ok) {
                throw new Error(data.message || 'Could not update user.')
            }

            await loadUsers()
            setSelectedUser(null)
            setEditingUser(false)

            alert('User updated successfully!')
        } catch (err) {
            alert(err.message || 'Something went wrong.')
        }
    }

    const filteredUsers = users.filter((user) => {
        const search = searchTerm.toLowerCase()

        return (
            user.full_name?.toLowerCase().includes(search) ||
            user.email?.toLowerCase().includes(search) ||
            user.phone?.includes(search) ||
            user.blood_group?.toLowerCase().includes(search)
        )
    })

    useEffect(() => {
        loadDashboard()
    }, [loadDashboard])

    const cards = [
        {
            title: 'Total Registered Users',
            value: statistics?.totalUsers ?? 0,
            description: 'All registered accounts',
            icon: Users,
            iconStyle: 'bg-blue-50 text-blue-700',
        },
        {
            title: 'Total Administrators',
            value: statistics?.totalAdmins ?? 0,
            description: 'Accounts with admin access',
            icon: ShieldCheck,
            iconStyle: 'bg-purple-50 text-purple-700',
        },
        {
            title: 'Registered Donors',
            value: statistics?.totalDonors ?? '—',
            description: 'Donor count not yet connected',
            icon: Droplet,
            iconStyle: 'bg-red-50 text-red-700',
        },
        {
            title: 'Available Donors',
            value: statistics?.availableDonors ?? '—',
            description: 'Availability statistics not yet connected',
            icon: UserCheck,
            iconStyle: 'bg-green-50 text-green-700',
        },
    ]

    return (
        <div className="min-h-screen bg-slate-50 text-slate-800">
            {/* Mobile overlay */}
            {sidebarOpen && (
                <button
                    type="button"
                    aria-label="Close navigation"
                    onClick={() => {
                        setActiveSection('dashboard')
                        setSidebarOpen(false)
                    }}
                    className="fixed inset-0 z-40 bg-slate-950/40 lg:hidden"
                />
            )}

            {/* Sidebar */}
            <aside
                className={`fixed inset-y-0 left-0 z-50 flex w-72 flex-col bg-white shadow-sm transition-transform duration-200 lg:translate-x-0 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'
                    }`}
            >
                <div className="flex h-20 items-center justify-between border-b border-slate-100 px-6">
                    <div className="flex items-center gap-3">
                        <div className="rounded-xl bg-red-700 p-2.5 text-white">
                            <Droplet size={25} fill="currentColor" />
                        </div>

                        <div>
                            <h1 className="text-lg font-extrabold text-slate-900">
                                BloodSearch
                            </h1>
                            <p className="text-xs text-slate-500">Admin Panel</p>
                        </div>
                    </div>

                    <button
                        type="button"
                        aria-label="Close sidebar"
                        onClick={() => {
                            setActiveSection('dashboard')
                            setSidebarOpen(false)
                        }}
                        className="text-slate-500 lg:hidden"
                    >
                        <X size={22} />
                    </button>
                </div>

                <div className="px-4 py-6">
                    <p className="mb-3 px-3 text-xs font-bold uppercase tracking-wider text-slate-400">
                        Main Menu
                    </p>

                    <button
                        type="button"
                        onClick={() => setSidebarOpen(false)}
                        className="flex w-full items-center gap-3 rounded-xl bg-red-50 px-4 py-3 text-left font-semibold text-red-700"
                    >
                        <LayoutDashboard size={20} />
                        Dashboard Overview
                    </button>

                    <button
                        type="button"
                        onClick={() => {
                            setActiveSection('users')
                            setSidebarOpen(false)
                            loadUsers()
                        }}
                        className={`mt-3 flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left text-sm font-semibold transition ${activeSection === 'users'
                            ? 'bg-red-50 text-red-700'
                            : 'text-slate-500 hover:bg-slate-50'
                            }`}
                    >
                        <Users size={20} />
                        <span>User Management</span>
                    </button>

                    <button
                        type="button"
                        onClick={() => {
                            setActiveSection('donors')
                            setSidebarOpen(false)
                            loadDonors()
                        }}
                        className={`mt-3 flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left text-sm font-semibold transition ${activeSection === 'donors'
                            ? 'bg-red-50 text-red-700'
                            : 'text-slate-500 hover:bg-slate-50'
                            }`}
                    >
                        <Droplet size={20} />
                        <span>Donor Management</span>
                    </button>
                </div>

                <div className="mt-auto border-t border-slate-100 p-4">
                    <div className="mb-4 flex items-center gap-3 rounded-xl bg-slate-50 p-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-100 font-bold text-red-700">
                            {(admin?.fullName || 'A').charAt(0).toUpperCase()}
                        </div>

                        <div className="min-w-0">
                            <p className="truncate text-sm font-bold text-slate-800">
                                {admin?.fullName || 'Administrator'}
                            </p>
                            <p className="truncate text-xs text-slate-500">
                                {admin?.email || ''}
                            </p>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={logout}
                        className="flex w-full items-center gap-3 rounded-xl px-4 py-3 font-semibold text-red-700 transition hover:bg-red-50"
                    >
                        <LogOut size={20} />
                        Logout
                    </button>
                </div>
            </aside>

            {/* Main content */}
            <main className="min-h-screen lg:ml-72">
                <header className="sticky top-0 z-30 flex h-20 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-8">
                    <div className="flex items-center gap-3">
                        <button
                            type="button"
                            aria-label="Open navigation"
                            onClick={() => setSidebarOpen(true)}
                            className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
                        >
                            <Menu size={23} />
                        </button>

                        <div>
                            <h2 className="text-lg font-extrabold text-slate-900 sm:text-xl">
                                Dashboard Overview
                            </h2>
                            <p className="hidden text-sm text-slate-500 sm:block">
                                Welcome back, {admin?.fullName || 'Administrator'}!
                            </p>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={loadDashboard}
                        disabled={loading}
                        className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 sm:px-4"
                    >
                        <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
                        <span className="hidden sm:inline">Refresh</span>
                    </button>
                </header>

                <div className="p-4 sm:p-8">
                    {activeSection === 'users' ? (
                        <section>
                            <div className="mb-6">
                                <h2 className="text-2xl font-extrabold text-slate-900">
                                    User Management
                                </h2>
                                <p className="mt-2 text-sm text-slate-500">
                                    View all registered users of BloodSearch.
                                </p>
                            </div>

                            {usersError && (
                                <div className="mb-4 rounded-xl bg-red-50 p-4 text-red-700">
                                    {usersError}
                                </div>
                            )}
                            {/* User Search Box */}
                            <div className="mb-4">
                                <input
                                    type="text"
                                    placeholder="Search by name, email, phone or blood group..."
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                    className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-red-500 focus:ring-2 focus:ring-red-100"
                                />
                            </div>

                            <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
                                {usersLoading ? (
                                    <p className="p-8 text-center text-slate-500">
                                        Loading users...
                                    </p>
                                ) : users.length === 0 ? (
                                    <p className="p-8 text-center text-slate-500">
                                        No registered users found.
                                    </p>
                                ) : (
                                    <table className="w-full min-w-[900px] text-left text-sm">
                                        <thead className="bg-slate-50 text-slate-600">
                                            <tr>
                                                <th className="px-5 py-4">ID</th>
                                                <th className="px-5 py-4">Full Name</th>
                                                <th className="px-5 py-4">Email</th>
                                                <th className="px-5 py-4">Phone</th>
                                                <th className="px-5 py-4">Blood Group</th>
                                                <th className="px-5 py-4">Gender</th>
                                                <th className="px-5 py-4">Address</th>
                                                <th className="px-5 py-4">Action</th>
                                                <th className="px-5 py-4">Delete</th>
                                            </tr>
                                        </thead>

                                        <tbody className="divide-y divide-slate-100">
                                            {filteredUsers.map((user) => (
                                                <tr key={user.id} className="hover:bg-slate-50">
                                                    <td className="px-5 py-4">{user.id}</td>
                                                    <td className="px-5 py-4 font-semibold">
                                                        {user.full_name}
                                                    </td>
                                                    <td className="px-5 py-4">{user.email}</td>
                                                    <td className="px-5 py-4">{user.phone}</td>
                                                    <td className="px-5 py-4">
                                                        <span className="rounded-lg bg-red-50 px-3 py-1 font-bold text-red-700">
                                                            {user.blood_group}
                                                        </span>
                                                    </td>
                                                    <td className="px-5 py-4">{user.gender}</td>
                                                    <td className="px-5 py-4">{user.address}</td>
                                                    <td className="px-5 py-4">
                                                        <button
                                                            type="button"
                                                            onClick={() => setSelectedUser(user)}
                                                            className="rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-100"
                                                        >
                                                            View Details
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => openEditUser(user)}
                                                            className="ml-2 rounded-lg bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                                                        >
                                                            Edit
                                                        </button>

                                                    </td>
                                                    <td className="px-5 py-4">
                                                        <button
                                                            type="button"
                                                            onClick={() => deleteUser(user.id)}
                                                            className="rounded-lg bg-red-600 px-3 py-2 text-xs font-semibold text-white hover:bg-red-700"
                                                        >
                                                            Delete
                                                        </button>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                )}
                            </div>

                            <p className="mt-4 text-sm text-slate-500">
                                Total Registered Users: {filteredUsers.length}
                            </p>
                            {/* User Details Popup */}
                            {selectedUser && !editingUser && (
                                <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4">

                                    <div className="w-full max-w-2xl rounded-2xl bg-white p-6 shadow-xl">

                                        <div className="mb-6 flex items-center justify-between">
                                            <h2 className="text-xl font-extrabold text-slate-900">
                                                User Details
                                            </h2>

                                            <button
                                                type="button"
                                                onClick={() => setSelectedUser(null)}
                                                className="rounded-lg px-3 py-2 text-slate-500 hover:bg-slate-100"
                                            >
                                                <X size={22} />
                                            </button>
                                        </div>

                                        <div className="grid gap-4 sm:grid-cols-2">

                                            <div>
                                                <p className="text-sm text-slate-500">Full Name</p>
                                                <p className="font-semibold">{selectedUser.full_name || '—'}</p>
                                            </div>

                                            <div>
                                                <p className="text-sm text-slate-500">Email</p>
                                                <p className="font-semibold">{selectedUser.email || '—'}</p>
                                            </div>

                                            <div>
                                                <p className="text-sm text-slate-500">Phone</p>
                                                <p className="font-semibold">{selectedUser.phone || '—'}</p>
                                            </div>

                                            <div>
                                                <p className="text-sm text-slate-500">Blood Group</p>
                                                <p className="font-semibold text-red-700">
                                                    {selectedUser.blood_group || '—'}
                                                </p>
                                            </div>

                                            <div>
                                                <p className="text-sm text-slate-500">Gender</p>
                                                <p className="font-semibold">{selectedUser.gender || 'Not provided'}</p>
                                            </div>

                                            <div>
                                                <p className="text-sm text-slate-500">Date of Birth</p>
                                                <p className="font-semibold">
                                                    {selectedUser.date_of_birth
                                                        ? new Date(selectedUser.date_of_birth).toLocaleDateString()
                                                        : 'Not provided'}
                                                </p>
                                            </div>

                                            <div>
                                                <p className="text-sm text-slate-500">Weight</p>
                                                <p className="font-semibold">
                                                    {selectedUser.weight
                                                        ? `${selectedUser.weight} kg`
                                                        : 'Not provided'}
                                                </p>
                                            </div>

                                            <div>
                                                <p className="text-sm text-slate-500">Last Donation Date</p>
                                                <p className="font-semibold">
                                                    {selectedUser.last_donation_date
                                                        ? new Date(selectedUser.last_donation_date).toLocaleDateString()
                                                        : 'Never donated / Not provided'}
                                                </p>
                                            </div>

                                            <div className="sm:col-span-2">
                                                <p className="text-sm text-slate-500">Address</p>
                                                <p className="font-semibold">{selectedUser.address || '—'}</p>
                                            </div>

                                            <div className="sm:col-span-2">
                                                <p className="text-sm text-slate-500">Donation Availability</p>
                                                <p className="font-semibold">
                                                    {selectedUser.available_to_donate
                                                        ? 'Available'
                                                        : 'Not Available'}
                                                </p>
                                            </div>

                                        </div>

                                        <button
                                            type="button"
                                            onClick={() => setSelectedUser(null)}
                                            className="mt-6 w-full rounded-xl bg-red-700 px-4 py-3 font-semibold text-white hover:bg-red-800"
                                        >
                                            Close
                                        </button>

                                    </div>
                                </div>
                            )}

                            {/* Edit User Form */}
                            {editingUser && selectedUser && (
                                <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/50 p-4">
                                    <form
                                        onSubmit={handleUserUpdate}
                                        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl"
                                    >
                                        <div className="mb-6 flex items-center justify-between">
                                            <h2 className="text-xl font-bold text-gray-800">
                                                Edit User Information
                                            </h2>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setEditingUser(false)
                                                    setSelectedUser(null)
                                                }}
                                                className="text-2xl text-gray-500 hover:text-red-500"
                                            >
                                                &times;
                                            </button>
                                        </div>

                                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                                            <div>
                                                <label className="mb-1 block text-sm font-medium">Full Name</label>
                                                <input
                                                    type="text"
                                                    required
                                                    value={userForm.full_name}
                                                    onChange={(e) => setUserForm({ ...userForm, full_name: e.target.value })}
                                                    className="w-full rounded-lg border p-3"
                                                />
                                            </div>

                                            <div>
                                                <label className="mb-1 block text-sm font-medium">Email</label>
                                                <input
                                                    type="email"
                                                    required
                                                    value={userForm.email}
                                                    onChange={(e) => setUserForm({ ...userForm, email: e.target.value })}
                                                    className="w-full rounded-lg border p-3"
                                                />
                                            </div>

                                            <div>
                                                <label className="mb-1 block text-sm font-medium">Phone</label>
                                                <input
                                                    type="text"
                                                    required
                                                    value={userForm.phone}
                                                    onChange={(e) => setUserForm({ ...userForm, phone: e.target.value })}
                                                    className="w-full rounded-lg border p-3"
                                                />
                                            </div>

                                            <div>
                                                <label className="mb-1 block text-sm font-medium">Blood Group</label>
                                                <select
                                                    required
                                                    value={userForm.blood_group}
                                                    onChange={(e) => setUserForm({ ...userForm, blood_group: e.target.value })}
                                                    className="w-full rounded-lg border p-3"
                                                >
                                                    <option value="">Select Blood Group</option>
                                                    {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((group) => (
                                                        <option key={group} value={group}>{group}</option>
                                                    ))}
                                                </select>
                                            </div>

                                            <div>
                                                <label className="mb-1 block text-sm font-medium">Gender</label>
                                                <select
                                                    value={userForm.gender}
                                                    onChange={(e) => setUserForm({ ...userForm, gender: e.target.value })}
                                                    className="w-full rounded-lg border p-3"
                                                >
                                                    <option value="">Select Gender</option>
                                                    <option value="Male">Male</option>
                                                    <option value="Female">Female</option>
                                                    <option value="Other">Other</option>
                                                </select>
                                            </div>

                                            <div>
                                                <label className="mb-1 block text-sm font-medium">Date of Birth</label>
                                                <input
                                                    type="date"
                                                    value={userForm.date_of_birth}
                                                    onChange={(e) => setUserForm({ ...userForm, date_of_birth: e.target.value })}
                                                    className="w-full rounded-lg border p-3"
                                                />
                                            </div>

                                            <div>
                                                <label className="mb-1 block text-sm font-medium">Weight (kg)</label>
                                                <input
                                                    type="number"
                                                    value={userForm.weight}
                                                    onChange={(e) => setUserForm({ ...userForm, weight: e.target.value })}
                                                    className="w-full rounded-lg border p-3"
                                                />
                                            </div>

                                            <div>
                                                <label className="mb-1 block text-sm font-medium">Last Donation Date</label>
                                                <input
                                                    type="date"
                                                    value={userForm.last_donation_date}
                                                    onChange={(e) => setUserForm({ ...userForm, last_donation_date: e.target.value })}
                                                    className="w-full rounded-lg border p-3"
                                                />
                                            </div>

                                            <div className="md:col-span-2">
                                                <label className="mb-1 block text-sm font-medium">Address</label>
                                                <textarea
                                                    required
                                                    rows="3"
                                                    value={userForm.address}
                                                    onChange={(e) => setUserForm({ ...userForm, address: e.target.value })}
                                                    className="w-full rounded-lg border p-3"
                                                />
                                            </div>

                                            <div className="md:col-span-2">
                                                <label className="flex items-center gap-2">
                                                    <input
                                                        type="checkbox"
                                                        checked={userForm.available_to_donate}
                                                        onChange={(e) => setUserForm({
                                                            ...userForm,
                                                            available_to_donate: e.target.checked
                                                        })}
                                                        className="h-4 w-4"
                                                    />
                                                    <span className="text-sm font-medium">Available to Donate</span>
                                                </label>
                                            </div>
                                        </div>

                                        <div className="mt-6 flex justify-end gap-3">
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setEditingUser(false)
                                                    setSelectedUser(null)
                                                }}
                                                className="rounded-lg border px-5 py-2.5 font-medium text-gray-700 hover:bg-gray-100"
                                            >
                                                Cancel
                                            </button>

                                            <button
                                                type="submit"
                                                className="rounded-lg bg-blue-600 px-5 py-2.5 font-semibold text-white hover:bg-blue-700"
                                            >
                                                Save Changes
                                            </button>
                                        </div>
                                    </form>
                                </div>
                            )}

                        </section>

                    ) : activeSection === 'donors' ? (
                        <section>
                            <div className="mb-6">
                                <h2 className="text-2xl font-bold text-slate-800">
                                    Donor Management
                                </h2>
                                <p className="mt-1 text-sm text-slate-500">
                                    View and manage all registered blood donors.
                                </p>
                            </div>

                            <div className="mb-5">
                                <input
                                    type="text"
                                    placeholder="Search by name, email, phone or blood group..."
                                    value={donorSearch}
                                    onChange={(e) => setDonorSearch(e.target.value)}
                                    className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-red-400"
                                />
                            </div>

                            {donorsError && (
                                <p className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-600">
                                    {donorsError}
                                </p>
                            )}

                            <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                                {donorsLoading ? (
                                    <p className="p-6 text-center text-slate-500">
                                        Loading donors...
                                    </p>
                                ) : filteredDonors.length === 0 ? (
                                    <p className="p-6 text-center text-slate-500">
                                        No donors found.
                                    </p>
                                ) : (
                                    <table className="w-full text-left text-sm">
                                        <thead className="bg-slate-50 text-slate-600">
                                            <tr>
                                                <th className="p-4">ID</th>
                                                <th className="p-4">Name</th>
                                                <th className="p-4">Email</th>
                                                <th className="p-4">Phone</th>
                                                <th className="p-4">Blood Group</th>
                                                <th className="p-4">Address</th>
                                                <th className="p-4">Last Donation</th>
                                                <th className="p-4">Availability</th>
                                                <th className="p-4">Verification</th>
                                                <th className="p-4">Action</th>
                                            </tr>
                                        </thead>

                                        <tbody>
                                            {filteredDonors.map((donor) => (
                                                <tr key={donor.id} className="border-t border-slate-100">
                                                    <td className="p-4">{donor.id}</td>
                                                    <td className="p-4 font-medium">{donor.full_name}</td>
                                                    <td className="p-4">{donor.email}</td>
                                                    <td className="p-4">{donor.phone}</td>
                                                    <td className="p-4">
                                                        <span className="rounded-lg bg-red-50 px-3 py-1 font-semibold text-red-600">
                                                            {donor.blood_group}
                                                        </span>
                                                    </td>
                                                    <td className="p-4">{donor.address}</td>
                                                    <td className="p-4">
                                                        {donor.last_donation_date
                                                            ? new Date(donor.last_donation_date).toLocaleDateString()
                                                            : 'Never donated'}
                                                    </td>

                                                    <td className="p-4">
                                                        {Boolean(donor.is_verified) ? (
                                                            <span className="inline-flex items-center gap-1 rounded-full bg-green-50 px-3 py-1 text-xs font-bold text-green-700">
                                                                <ShieldCheck size={14} />
                                                                Verified
                                                            </span>
                                                        ) : (
                                                            <span className="inline-flex items-center rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-700">
                                                                Unverified
                                                            </span>
                                                        )}
                                                    </td>

                                                    <td className="p-4">
                                                        {donor.available_to_donate
                                                            ? 'Available'
                                                            : 'Not Available'}
                                                    </td>
                                                    <td className="p-4">
                                                        <div className="flex items-center gap-2">
                                                            <button
                                                                type="button"
                                                                onClick={() => setSelectedDonor(donor)}
                                                                className="rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-100"
                                                            >
                                                                View Details
                                                            </button>

                                                            <button
                                                                type="button"
                                                                onClick={() => openEditDonor(donor)}
                                                                className="rounded-lg bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                                                            >
                                                                Edit
                                                            </button>

                                                            <button
                                                                type="button"
                                                                onClick={() => toggleDonorVerification(donor)}
                                                                className={`rounded-lg px-3 py-2 text-xs font-semibold text-white ${Boolean(donor.is_verified)
                                                                        ? 'bg-amber-600 hover:bg-amber-700'
                                                                        : 'bg-green-600 hover:bg-green-700'
                                                                    }`}
                                                            >
                                                                {Boolean(donor.is_verified) ? 'Unverify' : 'Verify'}
                                                            </button>

                                                        </div>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                )}
                            </div>

                            <p className="mt-4 text-sm font-semibold text-slate-600">
                                Total Donors: {filteredDonors.length}
                            </p>
                            {/* Donor Details Popup */}
                            {selectedDonor && (
                                <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4">
                                    <div className="w-full max-w-2xl rounded-2xl bg-white p-6 shadow-xl">

                                        <div className="mb-6 flex items-center justify-between">
                                            <h2 className="text-xl font-extrabold text-slate-900">
                                                Donor Details
                                            </h2>

                                            <button
                                                type="button"
                                                onClick={() => setSelectedDonor(null)}
                                                className="rounded-lg px-3 py-2 text-slate-500 hover:bg-slate-100"
                                            >
                                                <X size={22} />
                                            </button>
                                        </div>

                                        <div className="grid gap-4 sm:grid-cols-2">

                                            <div>
                                                <p className="text-sm text-slate-500">Full Name</p>
                                                <p className="font-semibold">{selectedDonor.full_name || '—'}</p>
                                            </div>

                                            <div>
                                                <p className="text-sm text-slate-500">Email</p>
                                                <p className="font-semibold">{selectedDonor.email || '—'}</p>
                                            </div>

                                            <div>
                                                <p className="text-sm text-slate-500">Phone</p>
                                                <p className="font-semibold">{selectedDonor.phone || '—'}</p>
                                            </div>

                                            <div>
                                                <p className="text-sm text-slate-500">Blood Group</p>
                                                <p className="font-semibold text-red-700">
                                                    {selectedDonor.blood_group || '—'}
                                                </p>
                                            </div>

                                            <div>
                                                <p className="text-sm text-slate-500">Gender</p>
                                                <p className="font-semibold">{selectedDonor.gender || '—'}</p>
                                            </div>

                                            <div>
                                                <p className="text-sm text-slate-500">Weight</p>
                                                <p className="font-semibold">
                                                    {selectedDonor.weight
                                                        ? `${selectedDonor.weight} kg`
                                                        : 'Not provided'}
                                                </p>
                                            </div>

                                            <div>
                                                <p className="text-sm text-slate-500">Last Donation Date</p>
                                                <p className="font-semibold">
                                                    {selectedDonor.last_donation_date
                                                        ? new Date(selectedDonor.last_donation_date).toLocaleDateString()
                                                        : 'Never donated'}
                                                </p>
                                            </div>

                                            <div>
                                                <p className="text-sm text-slate-500">Availability</p>
                                                <p className="font-semibold">
                                                    {selectedDonor.available_to_donate
                                                        ? 'Available'
                                                        : 'Not Available'}
                                                </p>
                                            </div>

                                            <div className="sm:col-span-2">
                                                <p className="text-sm text-slate-500">Address</p>
                                                <p className="font-semibold">{selectedDonor.address || '—'}</p>
                                            </div>

                                        </div>

                                        <button
                                            type="button"
                                            onClick={() => setSelectedDonor(null)}
                                            className="mt-6 w-full rounded-xl bg-red-700 px-4 py-3 font-semibold text-white hover:bg-red-800"
                                        >
                                            Close
                                        </button>

                                    </div>
                                </div>
                            )}

                            {/* Edit Donor Form */}
                            {editingDonor && selectedDonor && (
                                <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/50 p-4">
                                    <form
                                        onSubmit={handleDonorUpdate}
                                        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl"
                                    >
                                        <div className="mb-6 flex items-center justify-between">
                                            <h2 className="text-xl font-extrabold text-slate-900">
                                                Edit Donor Information
                                            </h2>

                                            <button
                                                type="button"
                                                onClick={() => setEditingDonor(false)}
                                                className="rounded-lg px-3 py-2 text-slate-500 hover:bg-slate-100"
                                            >
                                                <X size={22} />
                                            </button>
                                        </div>

                                        <div className="grid gap-4 sm:grid-cols-2">

                                            <div>
                                                <label className="mb-1 block text-sm font-semibold">Full Name</label>
                                                <input
                                                    required
                                                    value={donorForm.full_name}
                                                    onChange={(e) => setDonorForm({ ...donorForm, full_name: e.target.value })}
                                                    className="w-full rounded-lg border p-3"
                                                />
                                            </div>

                                            <div>
                                                <label className="mb-1 block text-sm font-semibold">Email</label>
                                                <input
                                                    type="email"
                                                    required
                                                    value={donorForm.email}
                                                    onChange={(e) => setDonorForm({ ...donorForm, email: e.target.value })}
                                                    className="w-full rounded-lg border p-3"
                                                />
                                            </div>

                                            <div>
                                                <label className="mb-1 block text-sm font-semibold">Phone</label>
                                                <input
                                                    required
                                                    value={donorForm.phone}
                                                    onChange={(e) => setDonorForm({ ...donorForm, phone: e.target.value })}
                                                    className="w-full rounded-lg border p-3"
                                                />
                                            </div>

                                            <div>
                                                <label className="mb-1 block text-sm font-semibold">Blood Group</label>
                                                <select
                                                    required
                                                    value={donorForm.blood_group}
                                                    onChange={(e) => setDonorForm({ ...donorForm, blood_group: e.target.value })}
                                                    className="w-full rounded-lg border p-3"
                                                >
                                                    {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((group) => (
                                                        <option key={group} value={group}>{group}</option>
                                                    ))}
                                                </select>
                                            </div>

                                            <div>
                                                <label className="mb-1 block text-sm font-semibold">Gender</label>
                                                <select
                                                    value={donorForm.gender}
                                                    onChange={(e) => setDonorForm({ ...donorForm, gender: e.target.value })}
                                                    className="w-full rounded-lg border p-3"
                                                >
                                                    <option value="">Select Gender</option>
                                                    <option value="Male">Male</option>
                                                    <option value="Female">Female</option>
                                                    <option value="Other">Other</option>
                                                </select>
                                            </div>

                                            <div>
                                                <label className="mb-1 block text-sm font-semibold">Weight (kg)</label>
                                                <input
                                                    type="number"
                                                    value={donorForm.weight}
                                                    onChange={(e) => setDonorForm({ ...donorForm, weight: e.target.value })}
                                                    className="w-full rounded-lg border p-3"
                                                />
                                            </div>

                                            <div>
                                                <label className="mb-1 block text-sm font-semibold">Last Donation Date</label>
                                                <input
                                                    type="date"
                                                    value={donorForm.last_donation_date}
                                                    onChange={(e) => setDonorForm({ ...donorForm, last_donation_date: e.target.value })}
                                                    className="w-full rounded-lg border p-3"
                                                />
                                            </div>

                                            <div>
                                                <label className="mb-1 block text-sm font-semibold">Address</label>
                                                <input
                                                    required
                                                    value={donorForm.address}
                                                    onChange={(e) => setDonorForm({ ...donorForm, address: e.target.value })}
                                                    className="w-full rounded-lg border p-3"
                                                />
                                            </div>

                                            <div className="sm:col-span-2">
                                                <label className="flex items-center gap-3 font-semibold">
                                                    <input
                                                        type="checkbox"
                                                        checked={donorForm.available_to_donate}
                                                        onChange={(e) => setDonorForm({
                                                            ...donorForm,
                                                            available_to_donate: e.target.checked
                                                        })}
                                                        className="h-4 w-4"
                                                    />
                                                    Available to Donate
                                                </label>
                                            </div>

                                        </div>

                                        <div className="mt-6 flex gap-3">
                                            <button
                                                type="submit"
                                                className="flex-1 rounded-xl bg-red-700 px-4 py-3 font-semibold text-white hover:bg-red-800"
                                            >
                                                Save Changes
                                            </button>

                                            <button
                                                type="button"
                                                onClick={() => setEditingDonor(false)}
                                                className="rounded-xl border px-5 py-3 font-semibold text-slate-600 hover:bg-slate-50"
                                            >
                                                Cancel
                                            </button>
                                        </div>
                                    </form>
                                </div>
                            )}

                        </section>
                    ) : (
                        <>
                            {/* Welcome banner */}
                            <section className="relative mb-8 overflow-hidden rounded-2xl bg-red-700 p-6 text-white sm:p-8">
                                <div className="absolute -right-12 -top-20 h-64 w-64 rounded-full bg-red-600 opacity-70" />

                                <div className="relative z-10 flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
                                    <div>
                                        <p className="mb-2 text-sm font-semibold text-red-100">
                                            ADMINISTRATION CENTER
                                        </p>
                                        <h3 className="text-2xl font-extrabold sm:text-3xl">
                                            Welcome to BloodSearch
                                        </h3>
                                        <p className="mt-2 max-w-xl text-sm leading-6 text-red-100 sm:text-base">
                                            Monitor your platform and help keep blood donation services
                                            organized.
                                        </p>
                                    </div>

                                    <div className="flex h-16 w-16 shrink-0 items-center justify-center self-start rounded-2xl bg-white/15 sm:self-center">
                                        <Activity size={34} />
                                    </div>
                                </div>
                            </section>

                            {/* Error message */}
                            {error && (
                                <div
                                    role="alert"
                                    className="mb-6 flex flex-col gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800 sm:flex-row sm:items-center"
                                >
                                    <AlertCircle size={22} className="shrink-0" />
                                    <div>
                                        <p className="font-bold">Unable to load dashboard</p>
                                        <p className="mt-1 text-sm">{error}</p>
                                    </div>

                                    <button
                                        type="button"
                                        onClick={loadDashboard}
                                        className="rounded-lg border border-red-200 px-3 py-2 text-sm font-semibold hover:bg-red-100 sm:ml-auto"
                                    >
                                        Try again
                                    </button>
                                </div>
                            )}

                            {/* Statistics */}
                            <section>
                                <div className="mb-5">
                                    <h3 className="text-lg font-extrabold text-slate-900">
                                        Platform Statistics
                                    </h3>
                                    <p className="mt-1 text-sm text-slate-500">
                                        An overview of your BloodSearch platform.
                                    </p>
                                </div>

                                <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
                                    {cards.map((card) => {
                                        const Icon = card.icon

                                        return (
                                            <article
                                                key={card.title}
                                                className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm transition hover:-translate-y-1 hover:shadow-md"
                                            >
                                                <div className="flex items-start justify-between gap-3">
                                                    <div
                                                        className={`rounded-xl p-3 ${card.iconStyle}`}
                                                    >
                                                        <Icon size={23} />
                                                    </div>

                                                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-500">
                                                        Overview
                                                    </span>
                                                </div>

                                                <p className="mt-5 text-sm font-medium text-slate-500">
                                                    {card.title}
                                                </p>

                                                <p className="mt-2 text-3xl font-extrabold text-slate-900">
                                                    {loading ? '...' : card.value}
                                                </p>

                                                <p className="mt-2 text-xs leading-5 text-slate-400">
                                                    {card.description}
                                                </p>
                                            </article>
                                        )
                                    })}
                                </div>
                            </section>

                            {/* Status panel */}
                            <section className="mt-8 grid gap-6 xl:grid-cols-2">
                                <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm">
                                    <div className="flex items-center gap-3">
                                        <div className="rounded-xl bg-green-50 p-3 text-green-700">
                                            <ShieldCheck size={24} />
                                        </div>

                                        <div>
                                            <h3 className="font-extrabold text-slate-900">
                                                Administrator Access
                                            </h3>
                                            <p className="text-sm text-slate-500">
                                                Current session information
                                            </p>
                                        </div>
                                    </div>

                                    <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
                                        <span className="text-sm text-slate-500">Account role</span>
                                        <span className="rounded-full bg-green-50 px-3 py-1 text-xs font-bold uppercase text-green-700">
                                            {admin?.role || 'Unknown'}
                                        </span>
                                    </div>

                                    <div className="mt-4 flex items-center justify-between">
                                        <span className="text-sm text-slate-500">Login email</span>
                                        <span className="max-w-[60%] break-all text-right text-sm font-semibold text-slate-700">
                                            {admin?.email || '—'}
                                        </span>
                                    </div>
                                </div>

                                <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm">
                                    <div className="flex items-center gap-3">
                                        <div className="rounded-xl bg-red-50 p-3 text-red-700">
                                            <Droplet size={24} />
                                        </div>

                                        <div>
                                            <h3 className="font-extrabold text-slate-900">
                                                BloodSearch Management
                                            </h3>
                                            <p className="text-sm text-slate-500">
                                                Platform management modules
                                            </p>
                                        </div>
                                    </div>

                                    <p className="mt-5 text-sm leading-6 text-slate-600">
                                        The dashboard overview is connected to your admin statistics
                                        API. User and donor management tables can be added next using
                                        your existing database and API routes.
                                    </p>

                                    <div className="mt-4 rounded-xl bg-amber-50 p-3 text-sm leading-5 text-amber-800">
                                        Donor statistics will appear when the backend provides those
                                        counts.
                                    </div>
                                </div>
                            </section>

                            <footer className="mt-10 border-t border-slate-200 py-6 text-center text-xs text-slate-400">
                                © {new Date().getFullYear()} BloodSearch · Administrator Panel
                            </footer>
                        </>
                    )}
                </div>
            </main >
        </div >
    )
}

export default AdminDashboard