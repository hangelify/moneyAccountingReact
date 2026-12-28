import type { ReactElement } from 'react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export const id = 'card';
export const title = 'Card';
export const order = 160;

const PADDINGS = ['sm', 'md', 'lg', 'xl'] as const;

export function Section(): ReactElement {
  return (
    <div className="space-y-3">
      {PADDINGS.map((padding) => (
        <Card key={padding} padding={padding} className="text-sm">
          padding: {padding}
        </Card>
      ))}
      <Card padding="none">
        <CardHeader>
          <CardTitle>With a header</CardTitle>
          <Badge variant="secondary">2</Badge>
        </CardHeader>
        <CardContent asChild className="divide-y text-sm">
          <ul>
            <li className="py-2">Bread</li>
            <li className="py-2">Milk</li>
          </ul>
        </CardContent>
      </Card>
      <Card asChild className="w-full text-left text-sm hover:bg-accent/40">
        <button type="button">asChild: the button is the card</button>
      </Card>
    </div>
  );
}
