import { useState, useEffect } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import api from '../utils/api';
import { toast } from 'react-toastify';
import ChatInterface from '../components/ChatInterface';

const AgencyDashboard = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedJobSeeker, setSelectedJobSeeker] = useState(null);
  const [showResumeModal, setShowResumeModal] = useState(false);
  const [resumeUrl, setResumeUrl] = useState('');
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteTargetId, setDeleteTargetId] = useState(null);
  const [onlineUsers, setOnlineUsers] = useState(new Set());

  useEffect(() => {
    if (user?.profile?.id) {
      fetchRequests();
    }
  }, [user]);

  // Realtime updates: new requests and presence
  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) return;

    const socket = io('http://localhost:5000', {
      auth: { token }
    });

    socket.on('connect', () => {
      console.log('Agency dashboard socket connected');
    });

    socket.on('server:new_request', (newRequest) => {
      setRequests((prev) => [newRequest, ...prev]);
    });

    socket.on('server:online_users', ({ userIds }) => {
      setOnlineUsers(new Set(userIds));
    });

    socket.on('server:user_online', ({ userId }) => {
      setOnlineUsers((prev) => {
        const next = new Set(prev);
        next.add(userId);
        return next;
      });
    });

    socket.on('server:user_offline', ({ userId }) => {
      setOnlineUsers((prev) => {
        const next = new Set(prev);
        next.delete(userId);
        return next;
      });
    });

    return () => {
      socket.close();
    };
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      logout();
      navigate('/login', { replace: true });
    };

    window.addEventListener('popstate', handlePopState);

    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, [logout, navigate]);

  const fetchRequests = async () => {
    try {
      const response = await api.get(`/agencies/${user.profile.id}/requests`);
      setRequests(response.data);
    } catch (error) {
      console.error('Failed to fetch requests:', error);
      toast.error('Failed to load job seeker requests');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteJobSeeker = async (jobSeekerId) => {
    try {
      await api.delete(`/agencies/${user.profile.id}/requests/${jobSeekerId}`);
      toast.success('Job seeker removed successfully');
      if (selectedJobSeeker?.jobSeekerId === jobSeekerId) {
        setSelectedJobSeeker(null);
      }
      fetchRequests();
    } catch (error) {
      console.error('Failed to delete job seeker request:', error);
      toast.error(error.response?.data?.message || 'Failed to delete job seeker');
    }
  };

  const handleAction = async (jobSeekerId, action) => {
    try {
      await api.post(
        `/agencies/${user.profile.id}/requests/${jobSeekerId}/action`,
        { action }
      );
      toast.success(`Job seeker ${action}ed successfully`);
      fetchRequests();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to process action');
    }
  };

  const handleViewResume = async (jobSeekerId) => {
    try {
      const response = await api.get(`/files/resume/${jobSeekerId}`, {
        responseType: 'blob'
      });
      const blob = new Blob([response.data], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      setResumeUrl(url);
      setShowResumeModal(true);
    } catch (error) {
      toast.error('Failed to load resume');
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'accepted':
        return 'bg-green-100 text-green-800';
      case 'rejected':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-yellow-100 text-yellow-800';
    }
  };

  const getInitials = (firstName, lastName) => {
    return `${firstName?.[0] || ''}${lastName?.[0] || ''}`.toUpperCase();
  };

  const profileImageUrl = user?.profileImage
    ? `http://localhost:5000/${user.profileImage}`
    : null;

  const primaryAgencyImage = user?.profile?.agency_image || null;
  const secondaryAgencyImage = user?.profile?.agency_secondary_image || primaryAgencyImage;

  const totalRequests = requests.length;
  const acceptedJobSeekers = requests.filter((r) => r.status === 'accepted');
  const acceptedCount = acceptedJobSeekers.length;
  const pendingCount = requests.filter((r) => r.status === 'pending').length;
  const rejectedCount = requests.filter((r) => r.status === 'rejected').length;

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Top Bar */}
      <div className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-4">
            <h1 className="text-2xl font-bold text-gray-800">
              {user?.profile?.agency_name || 'Agency Dashboard'}
            </h1>
            <div className="flex items-center gap-4">
              <div
                className="w-10 h-10 rounded-full bg-blue-600 flex items-center justify-center text-white font-semibold cursor-pointer hover:bg-blue-700 transition-colors"
                style={{
                  backgroundImage: profileImageUrl ? `url(${profileImageUrl})` : 'none',
                  backgroundSize: 'cover',
                  backgroundPosition: 'center'
                }}
              >
                {!profileImageUrl && getInitials(user?.firstName, user?.lastName)}
              </div>
              <button
                onClick={handleLogout}
                className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
              >
                Logout
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Agency details with modern alternating layout */}
        {user?.profile && (
          <div className="bg-white rounded-xl shadow-lg overflow-hidden mb-6">
            {/* Hero Section with Agency Name and Primary Image */}
            <div className="bg-gradient-to-r from-blue-600 to-blue-700 text-white p-8 md:p-12">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
                <div className="space-y-4">
                  <h1 className="text-3xl md:text-4xl font-bold">
                    {user.profile.agency_name}
                  </h1>
                  {user.profile.established_year && (
                    <p className="text-blue-100 text-lg">
                      Established {user.profile.established_year}
                    </p>
                  )}
                  {user.profile.work_area && (
                    <p className="text-blue-100">
                      📍 {user.profile.work_area}
                    </p>
                  )}
                  <div className="pt-4">
                    <p className="font-semibold mb-2">📞 Contact</p>
                    <p className="text-lg">{user.profile.contact_number || user.phone}</p>
                  </div>
                </div>
                <div className="flex justify-center md:justify-end">
                  {primaryAgencyImage && (
                    <img
                      src={`http://localhost:5000/${primaryAgencyImage}`}
                      alt={user.profile.agency_name}
                      className="w-48 h-48 md:w-64 md:h-64 rounded-2xl object-cover shadow-2xl border-4 border-white/20"
                    />
                  )}
                </div>
              </div>
            </div>

            {/* Achievements Section - Image Left, Content Right */}
            {user.profile.achievements && (
              <div className="bg-gray-50 p-8 md:p-12">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
                  <div className="flex justify-center md:justify-end order-2 md:order-1">
                    {secondaryAgencyImage && (
                      <img
                        src={`http://localhost:5000/${secondaryAgencyImage}`}
                        alt="Achievements"
                        className="w-40 h-40 md:w-56 md:h-56 rounded-2xl object-cover shadow-xl"
                      />
                    )}
                  </div>
                  <div className="order-1 md:order-2 space-y-4">
                    <h2 className="text-2xl md:text-3xl font-bold text-gray-800 flex items-center gap-2">
                      🏆 Our Achievements
                    </h2>
                    <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-200">
                      <p className="text-gray-700 whitespace-pre-wrap leading-relaxed">
                        {user.profile.achievements}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Responsibilities Section - Content Left, Image Right */}
            {user.profile.responsibilities && (
              <div className="bg-white p-8 md:p-12">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
                  <div className="space-y-4">
                    <h2 className="text-2xl md:text-3xl font-bold text-gray-800 flex items-center gap-2">
                      💼 Responsibilities & Services
                    </h2>
                    <div className="bg-gradient-to-br from-blue-50 to-indigo-50 rounded-xl p-6 shadow-sm border border-blue-200">
                      <p className="text-gray-700 whitespace-pre-wrap leading-relaxed">
                        {user.profile.responsibilities}
                      </p>
                    </div>
                  </div>
                  <div className="flex justify-center md:justify-start">
                    {secondaryAgencyImage && (
                      <img
                        src={`http://localhost:5000/${secondaryAgencyImage}`}
                        alt="Responsibilities"
                        className="w-40 h-40 md:w-56 md:h-56 rounded-2xl object-cover shadow-xl transform rotate-3 border-4 border-white"
                      />
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Additional Visual Section - Full Width Image Gallery */}
            {(primaryAgencyImage || secondaryAgencyImage) && (
              <div className="bg-gradient-to-br from-gray-900 to-gray-800 p-8 md:p-12">
                <div className="text-center mb-8">
                  <h2 className="text-2xl md:text-3xl font-bold text-white mb-2">
                    Our Gallery
                  </h2>
                  <p className="text-gray-300">A glimpse of our workspace and team</p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl mx-auto">
                  {primaryAgencyImage && (
                    <div className="group relative overflow-hidden rounded-2xl shadow-2xl">
                      <img
                        src={`http://localhost:5000/${primaryAgencyImage}`}
                        alt="Gallery 1"
                        className="w-full h-64 md:h-80 object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
                    </div>
                  )}
                  {secondaryAgencyImage && (
                    <div className="group relative overflow-hidden rounded-2xl shadow-2xl">
                      <img
                        src={`http://localhost:5000/${secondaryAgencyImage}`}
                        alt="Gallery 2"
                        className="w-full h-64 md:h-80 object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Statistics cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
          {/* Accepted / Total circle */}
          <div className="bg-white rounded-xl shadow-lg p-4 flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">Accepted / Total</p>
              <p className="text-lg font-semibold text-gray-800">
                {acceptedCount} / {totalRequests}
              </p>
            </div>
            <div className="w-16 h-16 rounded-full border-4 border-blue-500 flex items-center justify-center">
              <span className="text-sm font-semibold text-blue-600">
                {totalRequests > 0
                  ? Math.round((acceptedCount / totalRequests) * 100)
                  : 0}
                %
              </span>
            </div>
          </div>

          {/* Total requests */}
          <div className="bg-white rounded-xl shadow-lg p-4">
            <p className="text-sm text-gray-500">Total Requests</p>
            <p className="text-2xl font-bold text-gray-800 mt-1">{totalRequests}</p>
          </div>

          {/* Pending */}
          <div className="bg-white rounded-xl shadow-lg p-4">
            <p className="text-sm text-gray-500">Pending</p>
            <p className="text-2xl font-bold text-yellow-600 mt-1">{pendingCount}</p>
          </div>

          {/* Rejected */}
          <div className="bg-white rounded-xl shadow-lg p-4">
            <p className="text-sm text-gray-500">Rejected</p>
            <p className="text-2xl font-bold text-red-600 mt-1">{rejectedCount}</p>
          </div>
        </div>

        {loading ? (
          <div className="text-center py-12">Loading...</div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Job Seekers Table */}
            <div className="lg:col-span-2">
              <div className="bg-white rounded-xl shadow-lg p-6">
                <h2 className="text-2xl font-bold text-gray-800 mb-6">
                  Job Seeker Requests
                </h2>

                {requests.length === 0 ? (
                  <p className="text-gray-600 text-center py-8">
                    No job seeker requests yet.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead>
                        <tr className="border-b">
                          <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">
                            Registered Date
                          </th>
                          <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">
                            Name
                          </th>
                          <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">
                            Email
                          </th>
                          <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">
                            Phone
                          </th>
                          <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">
                            Gender
                          </th>
                          <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">
                            Hobbies
                          </th>
                          <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">
                            Resume
                          </th>
                          <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">
                            Status
                          </th>
                          <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">
                            Action
                          </th>
                          <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">
                            Delete
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {requests.map((request) => (
                          <tr key={request.id} className="border-b hover:bg-gray-50">
                            <td className="py-3 px-4 text-sm text-gray-600">
                              {request.registeredDate
                                ? new Date(request.registeredDate).toLocaleDateString('en-GB')
                                : '-'}
                            </td>
                            <td className="py-3 px-4 text-sm text-gray-600">
                              {request.firstName} {request.lastName}
                            </td>
                            <td className="py-3 px-4 text-sm text-gray-600">
                              {request.email}
                            </td>
                            <td className="py-3 px-4 text-sm text-gray-600">
                              {request.phone}
                            </td>
                            <td className="py-3 px-4 text-sm text-gray-600 capitalize">
                              {request.gender}
                            </td>
                            <td className="py-3 px-4 text-sm text-gray-600">
                              {request.hobbies || '-'}
                            </td>
                            <td className="py-3 px-4">
                              {request.hasResume ? (
                                <button
                                  onClick={() => handleViewResume(request.jobSeekerId)}
                                  className="text-blue-600 hover:text-blue-700 text-lg"
                                  title="View Resume"
                                >
                                  👁️
                                </button>
                              ) : (
                                <span className="text-gray-400">-</span>
                              )}
                            </td>
                            <td className="py-3 px-4">
                              <span
                                className={`px-3 py-1 rounded-full text-xs font-semibold ${getStatusColor(
                                  request.status
                                )}`}
                              >
                                {request.status.charAt(0).toUpperCase() +
                                  request.status.slice(1)}
                              </span>
                            </td>
                            <td className="py-3 px-4">
                              {request.status === 'pending' ? (
                                <div className="flex gap-2">
                                  <button
                                    onClick={() =>
                                      handleAction(request.jobSeekerId, 'accept')
                                    }
                                    className="px-3 py-1 bg-green-600 text-white text-xs rounded hover:bg-green-700"
                                  >
                                    Accept
                                  </button>
                                  <button
                                    onClick={() =>
                                      handleAction(request.jobSeekerId, 'reject')
                                    }
                                    className="px-3 py-1 bg-red-600 text-white text-xs rounded hover:bg-red-700"
                                  >
                                    Reject
                                  </button>
                                </div>
                              ) : (
                                <span className="text-gray-400 text-xs">
                                  {request.status === 'accepted'
                                    ? 'Accepted'
                                    : 'Rejected'}
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-4">
                              <button
                                onClick={() => {
                                  setDeleteTargetId(request.jobSeekerId);
                                  setShowDeleteModal(true);
                                }}
                                className="px-3 py-1 bg-red-600 text-white text-xs rounded hover:bg-red-700"
                              >
                                Delete
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>

            {/* Chat Sidebar */}
            <div className="lg:col-span-1">
              <div className="bg-white rounded-xl shadow-lg p-6">
                <h2 className="text-2xl font-bold text-gray-800 mb-6">Chat</h2>
                {acceptedJobSeekers.length === 0 ? (
                  <p className="text-gray-600 text-center py-8">
                    No accepted job seekers to chat with yet.
                  </p>
                ) : (
                  <div className="space-y-4">
                    {acceptedJobSeekers.map((request) => (
                      <button
                        key={request.jobSeekerId}
                        onClick={() => setSelectedJobSeeker(request)}
                        className={`w-full text-left p-4 rounded-lg border-2 transition-colors ${
                          selectedJobSeeker?.jobSeekerId === request.jobSeekerId
                            ? 'border-blue-600 bg-blue-50'
                            : 'border-gray-200 hover:border-gray-300'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <div className="relative w-10 h-10">
                            <div className="w-10 h-10 rounded-full bg-blue-600 flex items-center justify-center text-white font-semibold overflow-hidden">
                              {getInitials(request.firstName, request.lastName)}
                            </div>
                            {onlineUsers.has(request.jobSeekerId) && (
                              <span className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 rounded-full border-2 border-white" />
                            )}
                          </div>
                          <div>
                            <p className="font-semibold text-gray-800">
                              {request.firstName} {request.lastName}
                            </p>
                            <p className="text-sm text-gray-500">{request.email}</p>
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Chat Interface */}
      {selectedJobSeeker && (
        <ChatInterface
          agencyId={user.profile.id}
          jobSeekerId={selectedJobSeeker.jobSeekerId}
          jobSeekerUserId={selectedJobSeeker.jobSeekerId}
          jobSeekerName={`${selectedJobSeeker.firstName} ${selectedJobSeeker.lastName}`}
          isJobSeekerOnline={onlineUsers.has(selectedJobSeeker.jobSeekerId)}
          onClose={() => setSelectedJobSeeker(null)}
        />
      )}

      {/* Resume Modal */}
      {showResumeModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg max-w-4xl w-full max-h-[90vh] flex flex-col">
            <div className="flex justify-between items-center p-4 border-b">
              <h3 className="text-xl font-bold">Resume</h3>
              <button
                onClick={() => {
                  setShowResumeModal(false);
                  if (resumeUrl) {
                    URL.revokeObjectURL(resumeUrl);
                    setResumeUrl('');
                  }
                }}
                className="text-gray-500 hover:text-gray-700 text-2xl"
              >
                ×
              </button>
            </div>
            <div className="flex-1 overflow-auto p-4">
              {resumeUrl && (
                <iframe
                  src={resumeUrl}
                  className="w-full h-full min-h-[600px]"
                  title="Resume"
                />
              )}
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg max-w-md w-full shadow-xl">
            <div className="p-4 border-b">
              <h3 className="text-lg font-bold text-gray-800">Confirm Deletion</h3>
            </div>
            <div className="p-4">
              <p className="text-gray-700 mb-4">
                Are you sure you want to remove this job seeker from your requests?
              </p>
              <div className="flex justify-end gap-3">
                <button
                  onClick={() => {
                    setShowDeleteModal(false);
                    setDeleteTargetId(null);
                  }}
                  className="px-4 py-2 bg-gray-200 text-gray-800 rounded-md hover:bg-gray-300 text-sm"
                >
                  Cancel
                </button>
                <button
                  onClick={async () => {
                    if (!deleteTargetId) return;
                    await handleDeleteJobSeeker(deleteTargetId);
                    setShowDeleteModal(false);
                    setDeleteTargetId(null);
                  }}
                  className="px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700 text-sm"
                >
                  Delete
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Footer with social icons */}
      {user?.profile && (
        <footer className="mt-8 bg-gray-900 text-gray-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-sm">
              <span>
                &copy; 2025 {user.profile.agency_name}
              </span>
            </div>
            {user.profile.social_links && (
              <div className="flex items-center gap-4">
                {user.profile.social_links.website && (
                  <a
                    href={user.profile.social_links.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-8 h-8 rounded-full bg-gray-800 flex items-center justify-center hover:bg-blue-600 transition-colors"
                    title="Website"
                  >
                    <span className="text-xs font-semibold">W</span>
                  </a>
                )}
                {user.profile.social_links.linkedin && (
                  <a
                    href={user.profile.social_links.linkedin}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-8 h-8 rounded-full bg-gray-800 flex items-center justify-center hover:bg-blue-700 transition-colors"
                    title="LinkedIn"
                  >
                    <span className="text-xs font-semibold">in</span>
                  </a>
                )}
                {user.profile.social_links.twitter && (
                  <a
                    href={user.profile.social_links.twitter}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-8 h-8 rounded-full bg-gray-800 flex items-center justify-center hover:bg-sky-500 transition-colors"
                    title="Twitter"
                  >
                    <span className="text-xs font-semibold">T</span>
                  </a>
                )}
              </div>
            )}
          </div>
        </footer>
      )}
    </div>
  );
};

export default AgencyDashboard;

