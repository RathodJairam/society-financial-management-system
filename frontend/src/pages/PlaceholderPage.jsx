import { EmptyState } from '../components/common/EmptyState';
import { PageContainer } from '../components/common/PageContainer';
import { Card } from '../components/ui/Card';

export function PlaceholderPage({ title, description }) {
  return (
    <PageContainer title={title} description={description}>
      <Card>
        <EmptyState
          title={`${title} Module — Coming Soon`}
          description="This navigation route is part of the Phase 4.1 foundation layout. Full functionality and backend integration will be added in upcoming phases."
        />
      </Card>
    </PageContainer>
  );
}
