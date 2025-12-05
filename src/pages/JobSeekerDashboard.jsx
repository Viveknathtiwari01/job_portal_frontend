import { useState, useEffect } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import api from '../utils/api';
import ChatWidget from '../components/ChatWidget';
import { toast } from 'react-toastify';

const JobSeekerDashboard = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [agency, setAgency] = useState(null);
  const [requestStatus, setRequestStatus] = useState('pending');
  const [loading, setLoading] = useState(true);
  const [onlineUsers, setOnlineUsers] = useState(new Set());

  useEffect(() => {
    if (user) {
      fetchAgencyDetails();
      fetchRequestStatus();
    }
  }, [user]);

  // Realtime updates: request status and presence
  useEffect(() => {
    if (!user) return;

    const token = localStorage.getItem('token');
    if (!token) return;

    const socket = io('http://localhost:5000', {
      auth: { token }
    });

    socket.on('connect', () => {
      console.log('Job seeker dashboard socket connected');
    });

    socket.on('server:request_status_changed', (data) => {
      if (data.jobSeekerId === user.id) {
        setRequestStatus(data.status);
      }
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
  }, [user]);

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

  const fetchAgencyDetails = async () => {
    try {
      if (user?.profile?.selected_agency_id) {
        const response = await api.get(`/agencies/${user.profile.selected_agency_id}`);
        setAgency(response.data);
      }
    } catch (error) {
      console.error('Failed to fetch agency:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchRequestStatus = async () => {
    try {
      if (user?.id) {
        const response = await api.get(`/users/${user.id}/request-status`);
        if (response.data.status) {
          setRequestStatus(response.data.status);
        }
      }
    } catch (error) {
      console.error('Failed to fetch request status:', error);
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

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Top Bar */}
      <div className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-4">
            <h1 className="text-2xl font-bold text-gray-800">
              {user?.firstName} {user?.lastName}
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
        {loading ? (
          <div className="text-center py-12">Loading...</div>
        ) : agency ? (
          <div className="bg-white rounded-xl shadow-lg p-6">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl font-bold text-gray-800">Agency Details</h2>
              <span className={`px-4 py-2 rounded-full text-sm font-semibold ${getStatusColor(requestStatus)}`}>
                {requestStatus.charAt(0).toUpperCase() + requestStatus.slice(1)}
              </span>
            </div>

            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6 border-b pb-6 mb-6">
              <div className="flex items-center gap-4">
                {agency.agency_image && (
                  <img
                    src={`http://localhost:5000/${agency.agency_image}`}
                    alt={agency.agency_name}
                    className="w-16 h-16 rounded-full object-cover border"
                  />
                )}
                <div>
                  <h3 className="text-xl font-semibold text-gray-800">{agency.agency_name}</h3>
                  {agency.established_year && (
                    <p className="text-sm text-gray-500">Since {agency.established_year}</p>
                  )}
                  {agency.work_area && (
                    <p className="text-sm text-gray-600 mt-1">{agency.work_area}</p>
                  )}
                </div>
              </div>

              <div className="text-sm text-gray-600">
                <p className="font-semibold mb-1">Contact</p>
                <p>{agency.contact_number || agency.user?.phone}</p>
              </div>
            </div>

            {agency.achievements && (
              <div className="mb-4">
                <h3 className="text-lg font-semibold text-gray-700 mb-2">Achievements</h3>
                <p className="text-gray-600 whitespace-pre-wrap">{agency.achievements}</p>
              </div>
            )}

            {agency.responsibilities && (
              <div className="mb-4">
                <h3 className="text-lg font-semibold text-gray-700 mb-2">Responsibilities / Services</h3>
                <p className="text-gray-600 whitespace-pre-wrap">{agency.responsibilities}</p>
              </div>
            )}

            {agency.social_links && (
              <div className="border-t pt-4 mt-4 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                <p className="text-sm text-gray-500">
                  Connect with the agency:
                </p>
                <div className="flex items-center gap-4 text-sm">
                  {agency.social_links.website && (
                    <a
                      href={agency.social_links.website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-600 hover:text-blue-800 underline"
                    >
                      Website
                    </a>
                  )}
                  {agency.social_links.linkedin && (
                    <a
                      href={agency.social_links.linkedin}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-700 hover:text-blue-900 underline"
                    >
                      LinkedIn
                    </a>
                  )}
                  {agency.social_links.twitter && (
                    <a
                      href={agency.social_links.twitter}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sky-500 hover:text-sky-700 underline"
                    >
                      Twitter
                    </a>
                  )}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="bg-white rounded-xl shadow-lg p-6 text-center">
            <p className="text-gray-600">No agency selected. Please select an agency during registration.</p>
          </div>
        )}
      </div>

      {/* Chat Widget */}
      {agency && requestStatus === 'accepted' && (
        <ChatWidget
          agencyId={user?.profile?.selected_agency_id}
          jobSeekerId={user?.id}
          agencyUserId={agency.user?.id}
        />
      )}
    </div>
  );
};

export default JobSeekerDashboard;

