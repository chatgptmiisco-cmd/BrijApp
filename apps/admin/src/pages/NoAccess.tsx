import { EmptyState } from '../ds/ui.tsx';
export const NoAccess = () => <EmptyState title="No admin role on this account" body="You are signed in, but this account is not in the admin list. Ask the owner to add it." />;
