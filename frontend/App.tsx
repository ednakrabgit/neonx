import React, { useState, useEffect } from 'react';
import { TabType, FAQItem, DocItem } from './types.ts';
import Header from './components/Header.tsx';
import TabNavigation from './components/TabNavigation.tsx';
import ChatAssistant from './pages/ChatAssistant.tsx';
import FAQ from './pages/FAQ.tsx';
import DocumentLibrary from './pages/DocumentLibrary.tsx';
import WebSources from './pages/WebSources.tsx';
import UnansweredReport from './pages/UnansweredReport.tsx';
import AdminSettings from './pages/AdminSettings.tsx';
import { StorageService } from './services/storageService.ts';
import { Loader2 } from 'lucide-react';

export default function App() {
  const [activeTab, setActiveTab] = useState<TabType>(TabType.CHAT);
  
  // Auth State
  const [isAdmin, setIsAdmin] = useState<boolean>(false);
  const [adminPassword, setAdminPassword] = useState<string>('Pass@1234');
  const [showLoginModal, setShowLoginModal] = useState<boolean>(false);
  const [loginInput, setLoginInput] = useState<string>('');
  const [loginError, setLoginError] = useState<string>('');

  // Global Knowledge Base State (Loaded from GCS)
  const [faqs, setFaqs] = useState<FAQItem[]>([]);
  const [documents, setDocuments] = useState<DocItem[]>([]);
  const [isDataLoaded, setIsDataLoaded] = useState<boolean>(false);

  // Load data from GCS on mount
  useEffect(() => {
    const loadDataFromGCS = async () => {
      try {
        const [loadedDocs, loadedFaqs] = await Promise.all([
          StorageService.getDocuments(),
          StorageService.getFaqs()
        ]);
        setDocuments(loadedDocs);
        setFaqs(loadedFaqs);
      } catch (error) {
        console.error("Failed to load data from GCS:", error);
      } finally {
        setIsDataLoaded(true);
      }
    };

    loadDataFromGCS();
  }, []);

  const handleLogin = () => {
    if (loginInput === adminPassword) {
      setIsAdmin(true);
      setShowLoginModal(false);
      setLoginInput('');
      setLoginError('');
    } else {
      setLoginError('รหัสผ่านไม่ถูกต้อง');
    }
  };

  const handleLogout = () => {
    setIsAdmin(false);
    // Redirect to CHAT if currently on an admin-only tab
    if ([TabType.WEB, TabType.REPORT, TabType.ADMIN].includes(activeTab)) {
      setActiveTab(TabType.CHAT);
    }
  };

  const renderContent = () => {
    if (!isDataLoaded) {
      return (
        <div className="flex-1 flex flex-col items-center justify-center bg-white rounded-xl shadow-sm border border-gray-200">
          <Loader2 size={48} className="text-[#003399] animate-spin mb-4" />
          <h3 className="text-lg font-medium text-gray-800">กำลังเชื่อมต่อฐานข้อมูล...</h3>
          <p className="text-sm text-gray-500">กำลังดึงข้อมูลจาก GCS Bucket: viriyah-knowledge-base</p>
        </div>
      );
    }

    switch (activeTab) {
      case TabType.CHAT:
        return <ChatAssistant faqs={faqs} documents={documents} isAdmin={isAdmin} setFaqs={setFaqs} />;
      case TabType.FAQ:
        return <FAQ isAdmin={isAdmin} faqs={faqs} setFaqs={setFaqs} />;
      case TabType.DOCS:
        return <DocumentLibrary documents={documents} setDocuments={setDocuments} isAdmin={isAdmin} />;
      case TabType.WEB:
        return isAdmin ? <WebSources /> : <ChatAssistant faqs={faqs} documents={documents} isAdmin={isAdmin} setFaqs={setFaqs} />;
      case TabType.REPORT:
        return isAdmin ? <UnansweredReport /> : <ChatAssistant faqs={faqs} documents={documents} isAdmin={isAdmin} setFaqs={setFaqs} />;
      case TabType.ADMIN:
        return isAdmin ? <AdminSettings currentPassword={adminPassword} onPasswordChange={setAdminPassword} /> : <ChatAssistant faqs={faqs} documents={documents} isAdmin={isAdmin} setFaqs={setFaqs} />;
      default:
        return <ChatAssistant faqs={faqs} documents={documents} isAdmin={isAdmin} setFaqs={setFaqs} />;
    }
  };

  return (
    <div className="h-screen h-[100dvh] flex flex-col bg-gray-100 overflow-hidden">
      <Header 
        isAdmin={isAdmin} 
        onUserClick={() => isAdmin ? handleLogout() : setShowLoginModal(true)} 
      />
      
      <main className="flex-1 min-h-0 max-w-[1400px] w-full mx-auto p-2 sm:p-4 flex flex-col gap-2 sm:gap-4 overflow-hidden">
        <TabNavigation activeTab={activeTab} onTabChange={setActiveTab} isAdmin={isAdmin} />
        
        <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
          {renderContent()}
        </div>
      </main>

      <footer className="bg-[#011b4d] text-gray-400 text-[10px] sm:text-xs py-1.5 sm:py-3 flex-shrink-0">
        <div className="w-full max-w-[1400px] mx-auto px-3 sm:px-4 flex justify-between items-center gap-2">
          <div className="font-semibold text-white tracking-wider truncate">
            THE VIRIYAH INSURANCE <span className="hidden sm:inline text-gray-400 font-normal ml-2">| บริษัท วิริยะประกันภัย จำกัด (มหาชน)</span>
          </div>
          <div className="text-right text-[9px] sm:text-xs flex-shrink-0">
            <p className="hidden sm:block">ระบบนี้พัฒนาขึ้นเพื่อตัวแทน นายหน้า บมจ.วิริยะประกันภัย สำหรับการศึกษาและสนับสนุนคลังความรู้การเรียน</p>
            <p>© 1991 - 2026 บริษัท วิริยะประกันภัย จำกัด (มหาชน)</p>
          </div>
        </div>
      </footer>

      {/* Login Modal */}
      {showLoginModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 backdrop-blur-sm">
          <div className="bg-white rounded-xl shadow-xl p-6 w-full max-w-sm border border-gray-200">
            <h3 className="text-lg font-bold text-[#012b70] mb-4">เข้าสู่ระบบ Admin</h3>
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-1">รหัสผ่าน</label>
              <input
                type="password"
                value={loginInput}
                onChange={(e) => setLoginInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleLogin()}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                placeholder="กรอกรหัสผ่าน..."
                autoFocus
              />
              {loginError && <p className="text-red-500 text-xs mt-1">{loginError}</p>}
            </div>
            <div className="flex justify-end gap-2">
              <button 
                onClick={() => {
                  setShowLoginModal(false); 
                  setLoginError(''); 
                  setLoginInput('');
                }} 
                className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg text-sm font-medium transition-colors"
              >
                ยกเลิก
              </button>
              <button 
                onClick={handleLogin} 
                className="px-4 py-2 bg-[#003399] text-white rounded-lg text-sm font-medium hover:bg-blue-800 transition-colors"
              >
                เข้าสู่ระบบ
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
