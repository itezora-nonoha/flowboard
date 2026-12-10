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
import './App.css';

/**
 * Firebase の設定値があれば「ログイン + Firestore」、
 * なければ「デモモード（ログインなし・ブラウザ内保存）」で動く。
 * isFirebaseConfigured はビルド時に決まる定数なので、フックの呼び出し順は変わらない。
 */
export default function App() {
  return isFirebaseConfigured ? <FirebaseApp /> : <DemoApp />;
}

function FirebaseApp() {
  const { authState, signInWithGoogle, signOutUser } = useAuth();

  if (authState.status === 'loading') return <LoadingSpinner message="起動中…" />;
  if (authState.status === 'signed-out') return <LoginPage onSignIn={signInWithGoogle} />;
  return <SignedInApp user={authState.user} onSignOut={signOutUser} />;
}

function SignedInApp({ user, onSignOut }: { user: User; onSignOut: () => void }) {
  const api = useBoards(user);
  return <Workspace api={api} user={user} onSignOut={onSignOut} />;
}

function DemoApp() {
  const { reset, ...api } = useLocalBoards();
  return <Workspace api={api} onResetDemo={reset} />;
}

interface WorkspaceProps {
  api: BoardsApi;
  user?: User;
  onSignOut?: () => void;
  onResetDemo?: () => void;
}

function Workspace({ api, user, onSignOut, onResetDemo }: WorkspaceProps) {
  const { boards, currentBoard, currentBoardId, setCurrentBoardId, loading, saving } = api;
  const isMobile = useIsMobile();

  const handleAddBoard = async () => {
    const name = prompt('新しいボード名を入力してください');
    if (!name?.trim()) return;
    await api.addBoard(name.trim());
  };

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
    </div>
  );
}
