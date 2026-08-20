import React, { useState, useEffect } from 'react';
import { TabType, FAQItem, DocItem } from './types.ts';
import Header from './components/Header.tsx';
import TabNavigation from './components/TabNavigation.tsx';
import ChatAssistant from './pages/ChatAssistant.tsx';
import FAQ from './pages/FAQ.tsx';
import DocumentLibrary from './pages/DocumentLibrary.tsx';
import WebSources from './pages/WebSources.tsx';
import UnansweredReport from './pages/UnansweredReport.tsx';
import WeeklyReport from './pages/WeeklyReport.tsx';
import AdminSettings from './pages/AdminSettings.tsx';
import { StorageService } from './services/storageService.ts';
import { Loader2 } from 'lucide-react';

export default function App() {
  const [activeTab, setActiveTab] = useState<TabType>(TabType.CHAT);
  const [docSearchQuery, setDocSearchQuery] = useState<string>('');

  const handleNavigateToDocs = (docQuery?: string) => {
    if (docQuery !== undefined) {
      setDocSearchQuery(docQuery);
    }
    setActiveTab(TabType.DOCS);
  };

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
    if ([TabType.WEB, TabType.WEEKLY_REPORT, TabType.UNANSWERED, TabType.REPORT, TabType.ADMIN].includes(activeTab)) {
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
        return <ChatAssistant faqs={faqs} documents={documents} isAdmin={isAdmin} setFaqs={setFaqs} onNavigateToDocs={handleNavigateToDocs} />;
      case TabType.FAQ:
        return <FAQ isAdmin={isAdmin} faqs={faqs} setFaqs={setFaqs} />;
      case TabType.DOCS:
        return <DocumentLibrary documents={documents} setDocuments={setDocuments} isAdmin={isAdmin} initialSearch={docSearchQuery} onClearInitialSearch={() => setDocSearchQuery('')} />;
      case TabType.WEB:
        return isAdmin ? <WebSources /> : <ChatAssistant faqs={faqs} documents={documents} isAdmin={isAdmin} setFaqs={setFaqs} onNavigateToDocs={handleNavigateToDocs} />;
      case TabType.WEEKLY_REPORT:
        return isAdmin ? (
          <WeeklyReport
            faqs={faqs}
            setFaqs={setFaqs}
            documents={documents}
            onNavigateToDocs={handleNavigateToDocs}
            onNavigateToTab={setActiveTab}
          />
        ) : (
          <ChatAssistant faqs={faqs} documents={documents} isAdmin={isAdmin} setFaqs={setFaqs} onNavigateToDocs={handleNavigateToDocs} />
        );
      case TabType.UNANSWERED:
      case TabType.REPORT:
        return isAdmin ? (
          <UnansweredReport
            faqs={faqs}
            setFaqs={setFaqs}
            documents={documents}
            onNavigateToDocs={handleNavigateToDocs}
            onNavigateToTab={setActiveTab}
          />
        ) : (
          <ChatAssistant faqs={faqs} documents={documents} isAdmin={isAdmin} setFaqs={setFaqs} onNavigateToDocs={handleNavigateToDocs} />
        );
      case TabType.ADMIN:
        return isAdmin ? <AdminSettings currentPassword={adminPassword} onPasswordChange={setAdminPassword} /> : <ChatAssistant faqs={faqs} documents={documents} isAdmin={isAdmin} setFaqs={setFaqs} onNavigateToDocs={handleNavigateToDocs} />;
      default:
        return <ChatAssistant faqs={faqs} documents={documents} isAdmin={isAdmin} setFaqs={setFaqs} onNavigateToDocs={handleNavigateToDocs} />;
    }
  };


  return (
    <div className="h-screen h-[100dvh] flex flex-col bg-gray-100 overflow-hidden">
      <Header
        isAdmin={isAdmin}
        onUserClick={() => isAdmin ? handleLogout() : setShowLoginModal(true)}
      />

      <main className="flex-1 min-h-0 max-w-[1400px] w-full mx-auto p-2 sm:p-4 flex flex-col gap-2 sm:gap-4 overflow-hidden">
        <TabNavigation
          activeTab={activeTab}
          onTabChange={(tab) => {
            if (tab === TabType.DOCS && activeTab !== TabType.DOCS) {
              setDocSearchQuery('');
            }
            setActiveTab(tab);
          }}
          isAdmin={isAdmin}
        />

        <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
          {renderContent()}
        </div>
      </main>

      <footer className="bg-[#011B4D] text-gray-300 text-[10px] sm:text-xs py-2 sm:py-3 flex-shrink-0 border-t border-[#FCAF17]/40">
        <div className="w-full max-w-[1400px] mx-auto px-3 sm:px-4 flex justify-between items-center gap-2">
          <div className="font-bold text-white tracking-wider truncate">
            THE VIRIYAH INSURANCE <span className="hidden sm:inline text-gray-300 font-normal ml-2">| บริษัท วิริยะประกันภัย จำกัด (มหาชน)</span>
          </div>
          <div className="text-right text-[9px] sm:text-xs flex-shrink-0">
            <p className="hidden sm:block text-gray-300">ระบบนี้พัฒนาขึ้นเพื่อตัวแทน นายหน้า บมจ.วิริยะประกันภัย สำหรับการศึกษาและสนับสนุนคลังความรู้การเรียน</p>
            <p className="text-gray-400">© 1991 - 2026 บริษัท วิริยะประกันภัย จำกัด (มหาชน). สงวนสิทธิ์ความรู้ทั้งหมดตามประกาศ คปภ.</p>
          </div>
        </div>
      </footer>

      {/* Login Modal */}
      {showLoginModal && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl p-6 w-full max-w-sm border border-slate-200 animate-fade-in">
            <div className="flex items-center gap-2 mb-4 text-[#0033A2]">
              <div className="w-8 h-8 rounded-lg bg-[#0033A2] text-[#FCAF17] font-bold flex items-center justify-center text-sm border border-[#FCAF17]">
                V
              </div>
              <h3 className="text-lg font-bold text-[#0033A2]">เข้าสู่ระบบ Admin</h3>
            </div>
            <div className="mb-5">
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">รหัสผ่านเจ้าหน้าที่</label>
              <input
                type="password"
                value={loginInput}
                onChange={(e) => setLoginInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleLogin()}
                className="w-full px-4 py-2.5 border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#0033A2]/20 focus:border-[#0033A2] text-sm"
                placeholder="กรอกรหัสผ่าน..."
                autoFocus
              />
              {loginError && <p className="text-red-500 text-xs mt-1.5 font-medium">{loginError}</p>}
            </div>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => { setShowLoginModal(false); setLoginError(''); }}
                className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-xl text-sm font-medium transition-colors"
              >
                ยกเลิก
              </button>
              <button
                onClick={handleLogin}
                className="px-5 py-2 bg-[#0033A2] hover:bg-[#002880] text-white rounded-xl text-sm font-semibold shadow-md transition-all cursor-pointer"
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
