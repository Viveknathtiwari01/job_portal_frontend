import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../utils/api';
import { toast } from 'react-toastify';

const validateEmail = (email) => {
  // Must start with a letter, allow typical username chars (excluding '%'), single @, and a valid domain
  const re = /^[A-Za-z][A-Za-z0-9._+-]*@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
  return re.test(email.trim());
};

const validatePhone = (phone) => {
  const re = /^[6-9]\d{9}$/;
  return re.test(phone.replace(/\D/g, ''));
};

const validateFile = (file, allowedTypes, maxSizeMB) => {
  if (!file) return { valid: true };
  
  if (!allowedTypes.includes(file.type)) {
    return { valid: false, error: `File must be ${allowedTypes.join(', ')} format` };
  }
  
  if (file.size > maxSizeMB * 1024 * 1024) {
    return { valid: false, error: `File must be less than ${maxSizeMB}MB` };
  }
  
  return { valid: true };
};

const hobbyOptions = [
  'Reading',
  'Sports',
  'Music',
  'Traveling',
  'Gaming',
  'Cooking',
  'Coding'
];

const Register = () => {
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    gender: 'other',
    userType: 'job_seeker',
    hobbies: '',
    selectedAgencyId: '',
    agencyName: '',
    establishedYear: '',
    achievements: '',
    responsibilities: '',
    workArea: '',
    contactNumber: '',
    socialWebsite: '',
    socialLinkedin: '',
    socialTwitter: ''
  });
  const [selectedHobbies, setSelectedHobbies] = useState([]);
  const [agencies, setAgencies] = useState([]);
  const [profileImage, setProfileImage] = useState(null);
  const [agencyImage, setAgencyImage] = useState(null);
  const [resume, setResume] = useState(null);
  const [loading, setLoading] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const { register } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (formData.userType === 'job_seeker') {
      fetchAgencies();
    }
  }, [formData.userType]);

  const fetchAgencies = async () => {
    try {
      const response = await api.get('/agencies');
      setAgencies(response.data);
    } catch (error) {
      console.error('Failed to fetch agencies:', error);
    }
  };

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleHobbyChange = (e) => {
    const value = e.target.value;
    const checked = e.target.checked;

    setSelectedHobbies((prev) => {
      if (checked) {
        if (prev.includes(value)) return prev;
        return [...prev, value];
      }
      return prev.filter((hobby) => hobby !== value);
    });
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (e.target.name === 'profileImage') {
      setProfileImage(file);
    } else if (e.target.name === 'agencyImage') {
      setAgencyImage(file);
    } else if (e.target.name === 'resume') {
      setResume(file);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    // Client-side validation
    const validationErrors = {};

    // Common validations
    const nameRegex = /^[A-Za-z]{3,}$/;

    if (!formData.email.trim()) {
      validationErrors.email = 'Email is required';
    } else if (!validateEmail(formData.email)) {
      validationErrors.email = 'Please provide a valid email address';
    }
    if (!formData.phone.trim()) {
      validationErrors.phone = 'Phone number is required';
    } else if (!validatePhone(formData.phone)) {
      validationErrors.phone = 'Phone number must be 10 digits and start with 6, 7, 8, or 9';
    }

    // Job seeker specific validations
    if (formData.userType === 'job_seeker') {
      if (!formData.firstName.trim()) {
        validationErrors.firstName = 'First name is required for job seekers';
      } else if (!nameRegex.test(formData.firstName.trim())) {
        validationErrors.firstName = 'First name must be at least 3 letters (A-Z only)';
      }
      if (!formData.lastName.trim()) {
        validationErrors.lastName = 'Last name is required for job seekers';
      } else if (!nameRegex.test(formData.lastName.trim())) {
        validationErrors.lastName = 'Last name must be at least 3 letters (A-Z only)';
      }
      if (!formData.gender || formData.gender === 'other') {
        validationErrors.gender = 'Please select a valid gender for job seekers';
      }
    }

    // Agency specific validations
    if (formData.userType === 'agency') {
      if (!formData.agencyName.trim()) {
        validationErrors.agencyName = 'Agency name is required for agencies';
      }
    }

    // File validation
    if (profileImage) {
      const imageValidation = validateFile(
        profileImage, 
        ['image/jpeg', 'image/jpg', 'image/png', 'image/gif'], 
        5
      );
      if (!imageValidation.valid) {
        validationErrors.profileImage = imageValidation.error;
      }
    }

    if (formData.userType === 'job_seeker') {
      if (!resume) {
        validationErrors.resume = 'Resume is required for job seekers';
      } else {
        const resumeValidation = validateFile(
          resume, 
          ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'], 
          5
        );
        if (!resumeValidation.valid) {
          validationErrors.resume = resumeValidation.error;
        }
      }
    }

    if (Object.keys(validationErrors).length > 0) {
      setFieldErrors(validationErrors);
      toast.error('Please fix the highlighted fields');
      setLoading(false);
      return;
    }

    setFieldErrors({});

    const data = new FormData();

    // Derive first/last name for agencies from agency name so backend validators still pass
    let firstNameToSend = formData.firstName;
    let lastNameToSend = formData.lastName;
    if (formData.userType === 'agency') {
      const agencyName = formData.agencyName || '';
      const parts = agencyName.trim().split(' ');
      firstNameToSend = parts[0] || 'Agency';
      lastNameToSend = parts.slice(1).join(' ') || 'Admin';
    }

    data.append('firstName', firstNameToSend);
    data.append('lastName', lastNameToSend);
    data.append('email', formData.email);
    data.append('phone', formData.phone);
    data.append('gender', formData.userType === 'agency' ? 'other' : formData.gender);
    data.append('userType', formData.userType);

    if (profileImage) {
      data.append('profileImage', profileImage);
    }
    if (agencyImage && formData.userType === 'agency') {
      data.append('agencyImage', agencyImage);
    }

    if (formData.userType === 'job_seeker') {
      if (!resume) {
        toast.error('Resume is required for job seekers');
        setLoading(false);
        return;
      }
      data.append('resume', resume);
      data.append('hobbies', selectedHobbies.join(', '));
      if (formData.selectedAgencyId) {
        data.append('selectedAgencyId', formData.selectedAgencyId);
      }
    } else {
      data.append('agencyName', formData.agencyName);
      if (formData.establishedYear) {
        data.append('establishedYear', formData.establishedYear);
      }
      data.append('achievements', formData.achievements);
      data.append('responsibilities', formData.responsibilities);
      data.append('workArea', formData.workArea);
      data.append('contactNumber', formData.contactNumber || formData.phone);

      const socialLinks = {};
      if (formData.socialWebsite) socialLinks.website = formData.socialWebsite;
      if (formData.socialLinkedin) socialLinks.linkedin = formData.socialLinkedin;
      if (formData.socialTwitter) socialLinks.twitter = formData.socialTwitter;
      if (Object.keys(socialLinks).length > 0) {
        data.append('socialLinks', JSON.stringify(socialLinks));
      }
    }

    const result = await register(data);

    if (result.success) {
      toast.success('Registration successful! OTP sent to your email.');
      navigate('/verify-otp', { 
        state: { 
          email: formData.email,
          userType: formData.userType
        } 
      });
    } else {
      // Single error toast from backend message
      toast.error(result.message);
    }

    setLoading(false);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 py-12 px-4">
      <div className="max-w-2xl mx-auto bg-white rounded-2xl shadow-xl p-8">
        <h1 className="text-3xl font-bold text-center text-gray-800 mb-8">Register</h1>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* User Type on top */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              User Type *
            </label>
            <div className="flex gap-4">
              <label className="flex items-center">
                <input
                  type="radio"
                  name="userType"
                  value="job_seeker"
                  checked={formData.userType === 'job_seeker'}
                  onChange={handleChange}
                  className="mr-2"
                />
                Job Seeker
              </label>
              <label className="flex items-center">
                <input
                  type="radio"
                  name="userType"
                  value="agency"
                  checked={formData.userType === 'agency'}
                  onChange={handleChange}
                  className="mr-2"
                />
                Agency
              </label>
            </div>
          </div>

          {/* Name fields only for job seekers */}
          {formData.userType === 'job_seeker' && (
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  First Name *
                </label>
                <input
                  type="text"
                  name="firstName"
                  value={formData.firstName}
                  onChange={handleChange}
                  required
                  className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none ${
                    fieldErrors.firstName ? 'border-red-500' : 'border-gray-300'
                  }`}
                />
                {fieldErrors.firstName && (
                  <p className="mt-1 text-xs text-red-600">{fieldErrors.firstName}</p>
                )}
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Last Name *
                </label>
                <input
                  type="text"
                  name="lastName"
                  value={formData.lastName}
                  onChange={handleChange}
                  required
                  className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none ${
                    fieldErrors.lastName ? 'border-red-500' : 'border-gray-300'
                  }`}
                />
                {fieldErrors.lastName && (
                  <p className="mt-1 text-xs text-red-600">{fieldErrors.lastName}</p>
                )}
              </div>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Email *
            </label>
            <input
              type="email"
              name="email"
              value={formData.email}
              onChange={handleChange}
              required
              className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none ${
                fieldErrors.email ? 'border-red-500' : 'border-gray-300'
              }`}
            />
            {fieldErrors.email && (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.email}</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Phone *
            </label>
            <input
              type="tel"
              name="phone"
              value={formData.phone}
              onChange={handleChange}
              required
              className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none ${
                fieldErrors.phone ? 'border-red-500' : 'border-gray-300'
              }`}
            />
            {fieldErrors.phone && (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.phone}</p>
            )}
          </div>

          {formData.userType === 'job_seeker' && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Gender *
              </label>
              <select
                name="gender"
                value={formData.gender}
                onChange={handleChange}
                required
                className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none ${
                  fieldErrors.gender ? 'border-red-500' : 'border-gray-300'
                }`}
              >
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other</option>
              </select>
              {fieldErrors.gender && (
                <p className="mt-1 text-xs text-red-600">{fieldErrors.gender}</p>
              )}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              {formData.userType === 'agency' ? 'Agency Logo Image' : 'Profile Image'}
            </label>
            <input
              type="file"
              name="profileImage"
              accept="image/jpeg,image/png"
              onChange={handleFileChange}
              className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none ${
                fieldErrors.profileImage ? 'border-red-500' : 'border-gray-300'
              }`}
            />
            {fieldErrors.profileImage && (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.profileImage}</p>
            )}
          </div>

          {formData.userType === 'agency' && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Agency Image
              </label>
              <input
                type="file"
                name="agencyImage"
                accept="image/jpeg,image/png"
                onChange={handleFileChange}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
              />
            </div>
          )}

          {formData.userType === 'job_seeker' && (
            <>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Resume * (PDF or DOCX)
                </label>
                <input
                  type="file"
                  name="resume"
                  accept=".pdf,.doc,.docx"
                  onChange={handleFileChange}
                  required
                  className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none ${
                    fieldErrors.resume ? 'border-red-500' : 'border-gray-300'
                  }`}
                />
                {fieldErrors.resume && (
                  <p className="mt-1 text-xs text-red-600">{fieldErrors.resume}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Hobbies
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {hobbyOptions.map((hobby) => (
                    <label key={hobby} className="flex items-center text-sm text-gray-700">
                      <input
                        type="checkbox"
                        value={hobby}
                        checked={selectedHobbies.includes(hobby)}
                        onChange={handleHobbyChange}
                        className="mr-2"
                      />
                      {hobby}
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Select Agency
                </label>
                <select
                  name="selectedAgencyId"
                  value={formData.selectedAgencyId}
                  onChange={handleChange}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                >
                  <option value="">Select an agency</option>
                  {agencies.map((agency) => (
                    <option key={agency.id} value={agency.id}>
                      {agency.agency_name}
                    </option>
                  ))}
                </select>
              </div>
            </>
          )}

          {formData.userType === 'agency' && (
            <>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Agency Name *
                </label>
                <input
                  type="text"
                  name="agencyName"
                  value={formData.agencyName}
                  onChange={handleChange}
                  required
                  className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none ${
                    fieldErrors.agencyName ? 'border-red-500' : 'border-gray-300'
                  }`}
                />
                {fieldErrors.agencyName && (
                  <p className="mt-1 text-xs text-red-600">{fieldErrors.agencyName}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Established Year
                </label>
                <input
                  type="number"
                  name="establishedYear"
                  value={formData.establishedYear}
                  onChange={handleChange}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Achievements
                </label>
                <textarea
                  name="achievements"
                  value={formData.achievements}
                  onChange={handleChange}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                  rows="3"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Responsibilities
                </label>
                <textarea
                  name="responsibilities"
                  value={formData.responsibilities}
                  onChange={handleChange}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                  rows="3"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Work Area
                </label>
                <textarea
                  name="workArea"
                  value={formData.workArea}
                  onChange={handleChange}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                  rows="3"
                />
              </div>

              <div className="grid grid-cols-1 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Website URL
                  </label>
                  <input
                    type="url"
                    name="socialWebsite"
                    value={formData.socialWebsite}
                    onChange={handleChange}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                    placeholder="https://www.your-agency.com"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    LinkedIn URL
                  </label>
                  <input
                    type="url"
                    name="socialLinkedin"
                    value={formData.socialLinkedin}
                    onChange={handleChange}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                    placeholder="https://www.linkedin.com/company/your-agency"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Twitter URL
                  </label>
                  <input
                    type="url"
                    name="socialTwitter"
                    value={formData.socialTwitter}
                    onChange={handleChange}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                    placeholder="https://twitter.com/your-agency"
                  />
                </div>
              </div>
            </>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-blue-600 text-white py-2 rounded-lg font-semibold hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? (
              <span className="inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : (
              'Register'
            )}
          </button>
        </form>
      </div>
    </div>
  );
};

export default Register;

