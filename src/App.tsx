import { useState } from 'react';
import type { User } from 'firebase/auth';
import { isFirebaseConfigured } from './firebase/config';
import { useAuth } from './hooks/useAuth';
import { useBoards } from './hooks/useBoards';
import { useLocalBoards } from './hooks/useLocalBoards';
import { useIsMobile } from './hooks/useMediaQuery';
import type { BoardsApi } from './hooks/boardsApi';
import { LoginPage } from './components/auth/LoginPage';
import { TopBar } from './components/board/TopBar';
import { BoardView } from './components/board/BoardView';
import { MobileBoardView } from './components/board/MobileBoardView';
import { ProgressBar } from './components/board/ProgressBar';
import { LoadingSpinner, EmptyBoardState } from './components/ui/EmptyState';
import { SettingsDialog } from './components/settings/SettingsDialog';
import { NewBoardDialog } from './components/board/NewBoardDialog';
import { BackNavigationRoot } from './components/ui/BackNavigationRoot';
import { useBackHandler } from './hooks/backNavigation';
import { DisplaySettingsProvider } from './components/settings/DisplaySettingsProvider';
import './App.css';

/**
 * Firebase の設定値があれば「ログイン + Firestore」、
 * なければ「デモモード（ログインなし・ブラウザ内保存）」で動く。
 * isFirebaseConfigured はビルド時に決まる定数なので、フックの呼び出し順は変わらない。
 * Firebase 版でも、ログイン画面から「デモを試す」でデモモードに入れる。
 */
export default function App() {
  return (
    <DisplaySettingsProvider>
      {isFirebaseConfigured ? <FirebaseApp /> : <DemoApp />}
      <BackNavigationRoot />
    </DisplaySettingsProvider>
  );
}

/** リロードしてもデモモードを維持するためのキー（タブを閉じたらログイン画面に戻る） */
const DEMO_SESSION_KEY = 'flowboard-demo-active';

function FirebaseApp() {
  const { authState, signInWithGoogle, signOutUser } = useAuth();
  const [demoActive, setDemoActive] = useState(() => sessionStorage.getItem(DEMO_SESSION_KEY) === '1');

  const startDemo = () => {
    sessionStorage.setItem(DEMO_SESSION_KEY, '1');
    setDemoActive(true);
  };
  const exitDemo = () => {
    sessionStorage.removeItem(DEMO_SESSION_KEY);
    setDemoActive(false);
  };

  if (authState.status === 'loading') return <LoadingSpinner message="起動中…" />;
  if (authState.status === 'signed-out') {
    return demoActive
      ? <DemoApp onExitDemo={exitDemo} />
      : <LoginPage onSignIn={signInWithGoogle} onStartDemo={startDemo} />;
  }
  return <SignedInApp user={authState.user} onSignOut={signOutUser} />;
}

function SignedInApp({ user, onSignOut }: { user: User; onSignOut: () => void }) {
  const api = useBoards(user);
  return <Workspace api={api} user={user} onSignOut={onSignOut} />;
}

function DemoApp({ onExitDemo }: { onExitDemo?: () => void }) {
  const { reset, ...api } = useLocalBoards();
  return <Workspace api={api} onResetDemo={reset} onExitDemo={onExitDemo} />;
}

interface WorkspaceProps {
  api: BoardsApi;
  user?: User;
  onSignOut?: () => void;
  onResetDemo?: () => void;
  onExitDemo?: () => void;
}

function Workspace({ api, user, onSignOut, onResetDemo, onExitDemo }: WorkspaceProps) {
  const { boards, currentBoard, currentBoardId, setCurrentBoardId, loading, saving } = api;
  const isMobile = useIsMobile();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [newBoardOpen, setNewBoardOpen] = useState(false);

  const handleAddBoard = () => setNewBoardOpen(true);

  // 戻る操作でダイアログを閉じる
  useBackHandler(settingsOpen ? 1 : 0, () => setSettingsOpen(false));
  useBackHandler(newBoardOpen ? 1 : 0, () => setNewBoardOpen(false));

  return (
    <div className="app">
      <TopBar
        boards={boards}
        currentBoardId={currentBoardId}
        user={user ?? null}
        saving={saving}
        onSelectBoard={setCurrentBoardId}
        onAddBoard={handleAddBoard}
        onSignOut={onSignOut}
        onResetDemo={onResetDemo}
        onExitDemo={onExitDemo}
        onOpenSettings={() => setSettingsOpen(true)}
      />
      {!loading && currentBoard && <ProgressBar cards={currentBoard.cards} />}
      <div className="board-area">
        {loading ? (
          <LoadingSpinner />
        ) : !currentBoard ? (
          <EmptyBoardState onCreateBoard={handleAddBoard} />
        ) : isMobile ? (
          <MobileBoardView
            key={currentBoard.id}
            board={currentBoard}
            onUpdateColumns={api.updateColumnNames}
            onAddCard={api.addCard}
            onAddLinkedCard={api.addLinkedCard}
            onDeleteCard={api.removeCard}
            onRenameCard={api.renameCard}
            onToggleDone={api.toggleCardDone}
            onMoveCard={api.moveCard}
            onAddEdge={api.addEdge}
            onRemoveEdge={api.removeEdge}
          />
        ) : (
          <BoardView
            key={currentBoard.id}
            board={currentBoard}
            onUpdateColumns={api.updateColumnNames}
            onAddCard={api.addCard}
            onDeleteCard={api.removeCard}
            onToggleDone={api.toggleCardDone}
            onMoveCard={api.moveCard}
            onAddEdge={api.addEdge}
            onDeleteEdge={api.removeEdge}
          />
        )}
      </div>
      {settingsOpen && (
        <SettingsDialog
          boards={boards}
          currentBoard={boards.find(b => b.id === currentBoardId) ?? null}
          onUpdateBoardSettings={api.updateBoardSettings}
          onRenameBoard={api.renameBoard}
          onReorderBoards={api.reorderBoards}
          onDeleteBoard={api.removeBoard}
          onClose={() => setSettingsOpen(false)}
        />
      )}
      {newBoardOpen && (
        <NewBoardDialog
          onCreate={(name, columns) => {
            setNewBoardOpen(false);
            void api.addBoard(name, columns);
          }}
          onClose={() => setNewBoardOpen(false)}
        />
      )}
    </div>
  );
}
