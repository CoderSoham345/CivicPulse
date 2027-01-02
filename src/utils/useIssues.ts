import { useCallback, useEffect, useRef, useState } from 'react';
import { INITIAL_ISSUES } from '../data/seedIssues';
import { createIssueStore, IssueChange, STORAGE_KEY } from './issueStore';

export function useIssues() {
  const [store] = useState(() => createIssueStore(() => window.localStorage, INITIAL_ISSUES));
  const [issues, setIssues] = useState(store.load);
  const [saveFailed, setSaveFailed] = useState(false);
  const current = useRef(issues);

  const updateIssues = useCallback((change: IssueChange) => {
    // Written outside setIssues, because React may run state updaters twice.
    const result = store.apply(current.current, change);
    current.current = result.issues;
    setIssues(result.issues);
    setSaveFailed(!result.saved);
  }, [store]);

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== STORAGE_KEY && event.key !== null) return;
      current.current = store.sync(current.current);
      setIssues(current.current);
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [store]);

  return { issues, updateIssues, saveFailed };
}
