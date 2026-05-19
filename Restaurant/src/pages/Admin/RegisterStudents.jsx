import { useState } from 'react';
import Navbar from '../../components/Navbar';
import './RegisterStudents.css';
import api from '../../api/api';
import * as XLSX from 'xlsx';

const RegisterStudents = () => {
  const [mode, setMode] = useState('single'); // single, bulk, excel
  const [singleData, setSingleData] = useState({
    name: '',
    matric: '',
    email: '',
    password: ''
  });
  const [jsonInput, setJsonInput] = useState('');
  const [excelFile, setExcelFile] = useState(null);
  const [excelPreview, setExcelPreview] = useState([]);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);

  const handleSingleChange = (e) => {
    setSingleData({ ...singleData, [e.target.name]: e.target.value });
  };

  const handleSingleSubmit = async (e) => {
    e.preventDefault();
    setResult(null);

    if (singleData.password.length < 6) {
      setResult({ success: false, message: 'Password must be at least 6 characters' });
      return;
    }
    if (singleData.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(singleData.email)) {
      setResult({ success: false, message: 'Invalid email format' });
      return;
    }

    setLoading(true);

    try {
      await api.post('/auth/register', singleData);
      setResult({ success: true, message: 'Student registered successfully!' });
      setSingleData({ name: '', matric: '', email: '', password: '' });
    } catch (err) {
      setResult({ success: false, message: err.response?.data?.message || 'Registration failed' });
    } finally {
      setLoading(false);
    }
  };

  const handleBulkSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setResult(null);

    let students;
    try {
      students = JSON.parse(jsonInput);
      if (!Array.isArray(students)) throw new Error('Must be an array of objects');
    } catch (err) {
      setResult({ success: false, message: 'Invalid JSON. Must be an array of student objects.' });
      setLoading(false);
      return;
    }

    try {
      const res = await api.post('/auth/register/bulk', { students });
      setResult({ success: true, data: res.data });
      setJsonInput('');
    } catch (err) {
      setResult({ success: false, message: err.response?.data?.message || 'Bulk registration failed' });
    } finally {
      setLoading(false);
    }
  };

  const handleExcelChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const ext = file.name.split('.').pop()?.toLowerCase();
    if (!['xlsx', 'xls'].includes(ext)) {
      setResult({ success: false, message: 'Please upload .xlsx or .xls file' });
      setExcelFile(null);
      setExcelPreview([]);
      return;
    }

    setExcelFile(file);
    setResult(null);
    setExcelPreview([]);

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const data = evt.target.result;
        const workbook = XLSX.read(data, { type: 'binary' });
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];
        const json = XLSX.utils.sheet_to_json(worksheet, { header: 1 });

        // Preview first 5 data rows (skip header if present)
        const preview = json.slice(1, 6).map(row => ({
          matric: row[0] || '(missing)',
          name: row[1] || '(missing)',
          email: row[2] || '(missing)',
          password: row[3] ? '••••••' : '(missing)'
        }));

        setExcelPreview(preview);
      } catch (err) {
        console.error('Excel file read error:', err);
        setResult({ success: false, message: 'Failed to read the Excel file. Please check format.' });
        setExcelPreview([]);
      }
    };
    reader.onerror = () => {
      setResult({ success: false, message: 'Error reading file' });
    };
    reader.readAsBinaryString(file);
  };

  const handleExcelUpload = async () => {
    if (!excelFile) {
      setResult({ success: false, message: 'No file selected' });
      return;
    }

    setLoading(true);
    setResult(null);

    try {
      const data = await excelFile.arrayBuffer();
      const workbook = XLSX.read(data, { type: 'array' });
      const sheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[sheetName];
      const jsonData = XLSX.utils.sheet_to_json(worksheet, { 
        header: ['matric', 'name', 'email', 'password'],
        defval: '' 
      });

      // Skip header row, filter only rows with required fields
      const students = jsonData.slice(1).filter(s => 
        s.matric?.toString().trim() && 
        s.name?.toString().trim() && 
        s.email?.toString().trim() && 
        s.password?.toString().trim()
      );

      if (students.length === 0) {
        setResult({ success: false, message: 'No valid student rows found in Excel' });
        setLoading(false);
        return;
      }

      const res = await api.post('/auth/register/bulk', { students });

      setResult({
        success: true,
        message: `Success! ${res.data.successful || res.data.inserted} students added, ${res.data.failed || res.data.skipped || 0} failed/skipped.`
      });

      setExcelFile(null);
      setExcelPreview([]);
    } catch (err) {
      console.error('Bulk upload error:', err);
      setResult({
        success: false,
        message: err.response?.data?.message || 'Bulk upload failed. Check console for details.'
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="register-students-wrapper">
      <Navbar />
      <div className="register-students-container">
        <h1>Register Students</h1>
        <p>Add students one by one, via JSON, or Excel file</p>

        <div className="mode-selector">
          <button 
            onClick={() => setMode('single')} 
            className={mode === 'single' ? 'active' : ''}
          >
            Single Student
          </button>
          <button 
            onClick={() => setMode('bulk')} 
            className={mode === 'bulk' ? 'active' : ''}
          >
            Bulk (JSON)
          </button>
          <button 
            onClick={() => setMode('excel')} 
            className={mode === 'excel' ? 'active' : ''}
          >
            Bulk (Excel)
          </button>
        </div>

        {mode === 'single' && (
          <form onSubmit={handleSingleSubmit} className="single-form">
            <div className="input-group">
              <label>Full Name *</label>
              <input type="text" name="name" value={singleData.name} onChange={handleSingleChange} required />
            </div>
            <div className="input-group">
              <label>Matric Number *</label>
              <input type="text" name="matric" value={singleData.matric} onChange={handleSingleChange} required />
            </div>
            <div className="input-group">
              <label>Email </label>
              <input type="email" name="email" value={singleData.email} onChange={handleSingleChange} />
            </div>
            <div className="input-group">
              <label>Password *</label>
              <input type="password" name="password" value={singleData.password} onChange={handleSingleChange} required />
            </div>
            <button type="submit" className="orange-btn" disabled={loading}>
              {loading ? 'Registering...' : 'Register Student'}
            </button>
          </form>
        )}

        {mode === 'bulk' && (
          <form onSubmit={handleBulkSubmit} className="bulk-form">
            <p>Paste JSON array of students:</p>
            <textarea
              value={jsonInput}
              onChange={(e) => setJsonInput(e.target.value)}
              placeholder={`[
  {
    "name": "John Doe",
    "matric": "SCI/2021/0001",
    "email": "john@university.edu.ng",
    "password": "password123"
  }
]`}
              rows="12"
              required
            />
            <button type="submit" className="orange-btn" disabled={loading}>
              {loading ? 'Processing...' : 'Register All Students'}
            </button>
          </form>
        )}

        {mode === 'excel' && (
          <div className="excel-upload-section">
            <h3>Upload Excel File (.xlsx / .xls)</h3>
            <p>Required columns: matric, name, email, password</p>

            <input
              type="file"
              accept=".xlsx,.xls"
              onChange={handleExcelChange}
              disabled={loading}
            />

            {excelPreview?.length > 0 && (
              <div className="excel-preview">
                <h4>Preview (first 5 rows):</h4>
                <table>
                  <thead>
                    <tr>
                      <th>Matric</th>
                      <th>Name</th>
                      <th>Email</th>
                      <th>Password</th>
                    </tr>
                  </thead>
                  <tbody>
                    {excelPreview.map((row, i) => (
                      <tr key={i}>
                        <td>{row.matric || '(missing)'}</td>
                        <td>{row.name || '(missing)'}</td>
                        <td>{row.email || '(missing)'}</td>
                        <td>{row.password || '(missing)'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <button
              onClick={handleExcelUpload}
              disabled={!excelFile || loading}
              className="orange-btn"
            >
              {loading ? 'Uploading...' : 'Upload & Register Students'}
            </button>

            {result && (
              <div className={`result-message ${result.success ? 'success' : 'error'}`}>
                <p>{result.message}</p>
                {result.data && (
                  <div>
                    <p>Successful: {result.data.successful || result.data.inserted || 0}</p>
                    <p>Failed/Skipped: {result.data.failed || result.data.skipped || 0}</p>
                    {result.data.errors?.length > 0 && (
                      <ul>
                        {result.data.errors.map((e, i) => <li key={i}>{e}</li>)}
                      </ul>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default RegisterStudents;