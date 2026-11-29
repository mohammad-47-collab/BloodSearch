
import React, { useEffect, useState } from 'react'

function MyBloodRequests() {
    const [requests, setRequests] = useState([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')

    const [responses, setResponses] = useState({})
    const [loadingResponseId, setLoadingResponseId] = useState(null)
    const [responseErrors, setResponseErrors] = useState({})

    useEffect(() => {
        loadMyRequests()
    }, [])

    const loadMyRequests = async () => {
        const token = localStorage.getItem('bloodsearchToken')

        try {
            const response = await fetch(
                'http://localhost:5000/api/my-blood-requests',
                {
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            )

            const data = await response.json()

            if (!response.ok) {
                throw new Error(data.message || 'Could not load requests.')
            }

            setRequests(data.requests || [])

        } catch (err) {
            setError(err.message)
        } finally {
            setLoading(false)
        }
    }

    // Load Donor Responses
    const loadDonorResponses = async (requestId) => {
        const token = localStorage.getItem('bloodsearchToken')

        if (responses[requestId]) {
            setResponses(previous => {
                const updated = { ...previous }
                delete updated[requestId]
                return updated
            })
            return
        }

        setLoadingResponseId(requestId)

        try {
            const response = await fetch(
                `http://localhost:5000/api/blood-requests/${requestId}/responses`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            )

            const data = await response.json()

            if (!response.ok) {
                throw new Error(data.message || 'Could not load donor responses.')
            }

            setResponses(previous => ({
                ...previous,
                [requestId]: data.responses || []
            }))

            setResponseErrors(previous => ({
                ...previous,
                [requestId]: ''
            }))

        } catch (err) {
            setResponseErrors(previous => ({
                ...previous,
                [requestId]: err.message
            }))
        } finally {
            setLoadingResponseId(null)
        }
    }

    const handleResponseStatus = async (responseId, status, requestId) => {
        const token = localStorage.getItem('bloodsearchToken')

        try {
            const response = await fetch(
                `http://localhost:5000/api/blood-responses/${responseId}/status`,
                {
                    method: 'PATCH',
                    headers: {
                        'Content-Type': 'application/json',
                        Authorization: `Bearer ${token}`
                    },
                    body: JSON.stringify({ status })
                }
            )

            const data = await response.json()

            if (!response.ok) {
                throw new Error(data.message || 'Could not update response.')
            }

            setResponses(previous => ({
                ...previous,
                [requestId]: previous[requestId].map(item =>
                    item.response_id === responseId
                        ? { ...item, response_status: status }
                        : item
                )
            }))

            alert(data.message)

        } catch (error) {
            alert(error.message)
        }
    }

    const handleRequestStatus = async (requestId, status) => {
        const token = localStorage.getItem('bloodsearchToken')

        const confirmMessage = status === 'fulfilled'
            ? 'Have you received the required blood?'
            : 'Are you sure you want to cancel this request?'

        if (!window.confirm(confirmMessage)) return

        try {
            const response = await fetch(
                `http://localhost:5000/api/blood-requests/${requestId}/status`,
                {
                    method: 'PATCH',
                    headers: {
                        'Content-Type': 'application/json',
                        Authorization: `Bearer ${token}`
                    },
                    body: JSON.stringify({ status })
                }
            )

            const data = await response.json()

            if (!response.ok) {
                throw new Error(data.message || 'Could not update request.')
            }

            if (status === 'cancelled') {
                setRequests(previous =>
                    previous.filter(request => request.id !== requestId)
                )
            } else {
                setRequests(previous =>
                    previous.map(request =>
                        request.id === requestId
                            ? { ...request, status: 'fulfilled' }
                            : request
                    )
                )
            } 

            alert(data.message)

        } catch (error) {
            alert(error.message)
        }
    }



    return (
        <div style={{
            maxWidth: '1000px',
            margin: '40px auto',
            padding: '20px'
        }}>
            <h1>My Blood Requests</h1>
            <p>Manage your blood requests and donor responses.</p>

            {loading && <p>Loading your requests...</p>}

            {error && <p style={{ color: 'red' }}>{error}</p>}

            {!loading && !error && requests.length === 0 && (
                <p>You have not submitted any blood requests yet.</p>
            )}

            {requests.map(request => (
                <div
                    key={request.id}
                    style={{
                        border: '1px solid #ddd',
                        borderRadius: '12px',
                        padding: '20px',
                        marginTop: '20px',
                        background: 'white'
                    }}
                >
                    <h2 style={{ color: '#dc2626' }}>
                        {request.blood_group}
                    </h2>

                    <p><strong>Hospital:</strong> {request.hospital_name}</p>
                    <p><strong>Address:</strong> {request.address}</p>
                    <p><strong>Units Required:</strong> {request.units_required}</p>
                    <p><strong>Contact:</strong> {request.contact_number}</p>
                    <p><strong>Required Date:</strong> {String(request.required_date).slice(0, 10)}</p>
                    <p><strong>Status:</strong> {request.status}</p>

                    {request.status === 'active' && (
                        <div style={{
                            display: 'flex',
                            gap: '10px',
                            flexWrap: 'wrap',
                            marginTop: '15px'
                        }}>
                            <button
                                type="button"
                                onClick={() => handleRequestStatus(request.id, 'fulfilled')}
                                style={{
                                    background: '#16a34a',
                                    color: 'white',
                                    padding: '10px 16px',
                                    border: 'none',
                                    borderRadius: '7px',
                                    cursor: 'pointer'
                                }}
                            >
                                ✓ Mark as Fulfilled
                            </button>

                            <button
                                type="button"
                                onClick={() => handleRequestStatus(request.id, 'cancelled')}
                                style={{
                                    background: '#dc2626',
                                    color: 'white',
                                    padding: '10px 16px',
                                    border: 'none',
                                    borderRadius: '7px',
                                    cursor: 'pointer'
                                }}
                            >
                                ✕ Cancel Request
                            </button>
                        </div>
                    )}


                    <p>
                        <strong>Donor Responses:</strong>{' '}
                        {request.total_responses}
                    </p>

                    <button
                        type="button"
                        onClick={() => loadDonorResponses(request.id)}
                        disabled={loadingResponseId === request.id}
                        style={{
                            background: '#dc2626',
                            color: 'white',
                            padding: '10px 18px',
                            border: 'none',
                            borderRadius: '7px',
                            cursor: 'pointer',
                            marginTop: '10px'
                        }}
                    >
                        {loadingResponseId === request.id
                            ? 'Loading...'
                            : responses[request.id]
                                ? 'Hide Donor Responses'
                                : 'View Donor Responses'}
                    </button>

                    {responseErrors[request.id] && (
                        <p style={{ color: 'red' }}>
                            {responseErrors[request.id]}
                        </p>
                    )}

                    {responses[request.id] && (
                        <div style={{ marginTop: '20px' }}>
                            <h3>Interested Donors</h3>

                            {responses[request.id].length === 0 ? (
                                <p>No donors have responded yet.</p>
                            ) : (
                                responses[request.id].map(donor => (
                                    <div
                                        key={donor.response_id}
                                        style={{
                                            border: '1px solid #ddd',
                                            borderRadius: '10px',
                                            padding: '15px',
                                            marginTop: '12px',
                                            background: '#f9fafb'
                                        }}
                                    >
                                        <h3>{donor.donor_name}</h3>

                                        <p>
                                            <strong>Blood Group:</strong>{' '}
                                            {donor.donor_blood_group}
                                        </p>

                                        <p>
                                            <strong>Phone:</strong>{' '}
                                            {donor.donor_phone}
                                        </p>

                                        <p>
                                            <strong>Response Status:</strong>{' '}
                                            {donor.response_status}
                                        </p>

                                        {donor.response_status === 'pending' && (
                                            <div style={{
                                                display: 'flex',
                                                gap: '10px',
                                                marginTop: '12px'
                                            }}>
                                                <button
                                                    type="button"
                                                    onClick={() => handleResponseStatus(
                                                        donor.response_id,
                                                        'accepted',
                                                        request.id
                                                    )}
                                                    style={{
                                                        background: '#16a34a',
                                                        color: 'white',
                                                        padding: '9px 18px',
                                                        border: 'none',
                                                        borderRadius: '7px',
                                                        cursor: 'pointer'
                                                    }}
                                                >
                                                    ✓ Accept
                                                </button>

                                                <button
                                                    type="button"
                                                    onClick={() => handleResponseStatus(
                                                        donor.response_id,
                                                        'rejected',
                                                        request.id
                                                    )}
                                                    style={{
                                                        background: '#dc2626',
                                                        color: 'white',
                                                        padding: '9px 18px',
                                                        border: 'none',
                                                        borderRadius: '7px',
                                                        cursor: 'pointer'
                                                    }}
                                                >
                                                    ✕ Reject
                                                </button>
                                            </div>
                                        )}


                                        <p>
                                            <strong>Response Date:</strong>{' '}
                                            {String(donor.response_date).slice(0, 10)}
                                        </p>
                                    </div>
                                ))
                            )}
                        </div>
                    )}
                </div>
            ))}
        </div>
    )
}

export default MyBloodRequests
