import { useState, useEffect, useRef } from 'react';
import { io } from 'socket.io-client';
import api from '../utils/api';
import { useAuth } from '../context/AuthContext';

const ChatWidget = ({ agencyId, jobSeekerId, agencyUserId }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const [socket, setSocket] = useState(null);
  const [typing, setTyping] = useState(false);
  const [onlineUsers, setOnlineUsers] = useState(new Set());
  const messagesEndRef = useRef(null);
  const { user } = useAuth();

  const roomName = `room:${agencyId}:${jobSeekerId}`;

  useEffect(() => {
    if (!user || !agencyUserId) return;

    const token = localStorage.getItem('token');
    if (!token) return;

    const newSocket = io('http://localhost:5000', {
      auth: { token }
    });

    newSocket.on('connect', () => {
      console.log('Socket connected');
    });

    newSocket.on('server:new_message', (message) => {
      setMessages((prev) => [...prev, message]);
      scrollToBottom();
    });

    newSocket.on('server:typing', (data) => {
      setTyping(data.isTyping);
    });

    newSocket.on('server:online_users', ({ userIds }) => {
      setOnlineUsers(new Set(userIds));
    });

    newSocket.on('server:error', (error) => {
      console.error('Socket error:', error);
    });

    newSocket.on('server:user_online', ({ userId }) => {
      setOnlineUsers((prev) => {
        const next = new Set(prev);
        next.add(userId);
        return next;
      });
    });

    newSocket.on('server:user_offline', ({ userId }) => {
      setOnlineUsers((prev) => {
        const next = new Set(prev);
        next.delete(userId);
        return next;
      });
    });

    setSocket(newSocket);

    // Load previous messages for this conversation
    loadMessages();

    return () => {
      newSocket.close();
    };
  }, [user, agencyUserId]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const loadMessages = async () => {
    if (!user || !agencyUserId) return;
    try {
      const response = await api.get('/messages/conversation', {
        params: {
          userA: user.id,
          userB: agencyUserId
        }
      });
      setMessages(response.data);
    } catch (error) {
      console.error('Failed to load messages:', error);
    }
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleSendMessage = (e) => {
    e.preventDefault();
    if (!newMessage.trim() || !socket) return;

    socket.emit('client:send_message', {
      room: roomName,
      text: newMessage.trim()
    });

    setNewMessage('');
  };

  const handleTyping = () => {
    if (socket) {
      socket.emit('client:typing', { room: roomName });
    }
  };

  const handleStopTyping = () => {
    if (socket) {
      socket.emit('client:stop_typing', { room: roomName });
    }
  };

  return (
    <>
      {/* Chat Button */}
      {!isOpen && (
        <button
          onClick={() => setIsOpen(true)}
          className="fixed bottom-6 right-6 w-14 h-14 bg-gradient-to-br from-blue-600 to-indigo-600 text-white rounded-full shadow-xl hover:shadow-2xl hover:from-blue-700 hover:to-indigo-700 transition-all flex items-center justify-center text-2xl z-50 border border-white/40"
        >
          💬
        </button>
      )}

      {/* Chat Window */}
      {isOpen && (
        <div className="fixed bottom-6 right-6 w-96 h-[600px] bg-white/90 backdrop-blur-sm rounded-2xl shadow-2xl flex flex-col z-50 border border-gray-200/70">
          {/* Header */}
          <div className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white px-4 py-3 rounded-t-2xl flex justify-between items-center border-b border-white/10">
            <div className="flex flex-col">
              <span className="text-xs uppercase tracking-wide text-blue-100/80">Agency Chat</span>
              <h3 className="font-semibold text-sm mt-0.5">Chat</h3>
              <p className="text-[11px] text-blue-100 mt-0.5 flex items-center gap-1">
                <span
                  className={`inline-block w-2 h-2 rounded-full ${
                    onlineUsers.has(agencyUserId) ? 'bg-emerald-400' : 'bg-gray-400'
                  }`}
                />
                {onlineUsers.has(agencyUserId) ? 'Active' : 'Inactive'}
              </p>
            </div>
            <button
              onClick={() => setIsOpen(false)}
              className="w-7 h-7 flex items-center justify-center rounded-full bg-white/10 hover:bg-white/20 text-white text-lg transition-colors"
            >
              ×
            </button>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3 bg-gradient-to-b from-slate-50 to-slate-100">
            {messages.map((message) => {
              const created = message.created_at || message.createdAt;
              const fromUser = message.fromUser || {};
              const toUser = message.toUser || {};

              const currentUserId = user?.id != null ? Number(user.id) : null;
              const rawFromId = message.from_user_id ?? fromUser.id;
              const fromId = rawFromId != null ? Number(rawFromId) : null;

              // Outgoing = messages where sender id matches logged-in user id
              const isOwn = currentUserId != null && fromId != null && currentUserId === fromId;

              const selfUser = isOwn ? fromUser : toUser;
              const otherUser = isOwn ? toUser : fromUser;

              const getInitials = (u) => {
                const first = u.first_name || u.firstName;
                const last = u.last_name || u.lastName;
                return `${first?.[0] || ''}${last?.[0] || ''}`.toUpperCase();
              };

              const renderAvatar = (u, alignment) => {
                const isOnline = onlineUsers.has(u.id);
                const hasImage = !!u.profile_image;

                return (
                  <div className="relative w-8 h-8">
                    {hasImage ? (
                      <img
                        src={`http://localhost:5000/${u.profile_image}`}
                        alt={getInitials(u)}
                        className="w-8 h-8 rounded-full object-cover shadow-sm"
                      />
                    ) : (
                      <div
                        className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-semibold shadow-sm ${
                          alignment === 'self'
                            ? 'bg-blue-600 text-white'
                            : 'bg-gray-300 text-gray-800'
                        }`}
                      >
                        {getInitials(u)}
                      </div>
                    )}
                    {isOnline && (
                      <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-green-500 rounded-full border-2 border-white" />
                    )}
                  </div>
                );
              };

              return (
                <div
                  key={message.id}
                  className={`flex items-end gap-2 ${
                    isOwn ? 'justify-end' : 'justify-start'
                  }`}
                >
                  {!isOwn && renderAvatar(otherUser, 'other')}
                  <div
                    className={`max-w-[70%] rounded-2xl px-3 py-2.5 shadow-sm ${
                      isOwn
                        ? 'bg-blue-600 text-white'
                        : 'bg-white text-gray-800 border border-gray-200'
                    }`}
                  >
                    <p className="text-sm leading-relaxed break-words">{message.message_text}</p>
                    {created && (
                      <p
                        className={`text-[11px] mt-1 ${
                          isOwn ? 'text-blue-100/80' : 'text-gray-500'
                        }`}
                      >
                        {new Date(created).toLocaleString([], {
                          year: 'numeric',
                          month: 'short',
                          day: '2-digit',
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </p>
                    )}
                  </div>
                  {isOwn && renderAvatar(selfUser, 'self')}
                </div>
              );
            })}
            {typing && (
              <div className="flex justify-start">
                <div className="inline-flex items-center gap-2 bg-white border border-gray-200 rounded-2xl px-3 py-2 shadow-sm">
                  <span className="text-[11px] text-gray-500">Typing</span>
                  <div className="flex space-x-1">
                    <div className="w-1.5 h-1.5 bg-gray-500 rounded-full animate-bounce"></div>
                    <div className="w-1.5 h-1.5 bg-gray-500 rounded-full animate-bounce" style={{ animationDelay: '0.12s' }}></div>
                    <div className="w-1.5 h-1.5 bg-gray-500 rounded-full animate-bounce" style={{ animationDelay: '0.24s' }}></div>
                  </div>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Input */}
          <form onSubmit={handleSendMessage} className="px-4 py-3 border-t border-gray-200 bg-white/90 rounded-b-2xl">
            <div className="flex gap-2 items-center">
              <input
                type="text"
                value={newMessage}
                onChange={(e) => {
                  setNewMessage(e.target.value);
                  handleTyping();
                }}
                onBlur={handleStopTyping}
                placeholder="Type a message..."
                className="flex-1 px-3 py-2 text-sm border border-gray-300 rounded-xl bg-gray-50 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
              />
              <button
                type="submit"
                className="px-4 py-2 text-sm font-medium bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition-colors shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Send
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
};

export default ChatWidget;

