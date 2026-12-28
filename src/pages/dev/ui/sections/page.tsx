import type { ReactElement } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  PageContainer,
  PageHeader,
  Section as PageSection,
} from '@/components/ui/page';

export const id = 'page';
export const title = 'Page';
export const order = 170;

export function Section(): ReactElement {
  return (
    <PageContainer width="md" gap={6} className="rounded-md border">
      <PageHeader
        title="Page title"
        back={
          <a href="#page" className="text-sm text-muted-foreground underline">
            ← Back
          </a>
        }
        actions={<Button size="sm">Action</Button>}
      >
        <p className="text-sm text-muted-foreground">Subtitle</p>
      </PageHeader>
      <PageSection title="Section, lg">
        <Card className="text-sm">Content</Card>
      </PageSection>
      <PageSection title="Section, sm" size="sm">
        <Card className="text-sm">Content</Card>
      </PageSection>
    </PageContainer>
  );
}
