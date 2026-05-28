import { StatCard } from '@/components/ui/StatCard'
import { Card, CardHeader, CardTitle, CardBody, CardFooter } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { Input, Select } from '@/components/ui/Input'
import { SkeletonCard } from '@/components/ui/Skeleton'
import { EmptyState } from '@/components/ui/EmptyState'
import { AlertTriangle, Plus, Shield, Zap } from 'lucide-react'

export default function ComponentGallery() {
  return (
    <div className="page-container space-y-10">
      <h1 className="text-3xl font-display font-bold text-surface-900 dark:text-surface-50">
        RoadSOS Component Gallery
      </h1>
      <p className="text-surface-400">Development preview of all UI primitives</p>

      {/* Buttons */}
      <section>
        <h2 className="text-lg font-semibold mb-4">Buttons</h2>
        <div className="flex flex-wrap gap-3">
          <Button>Primary</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="danger">Danger</Button>
          <Button variant="outline">Outline</Button>
          <Button loading>Loading</Button>
          <Button size="sm">Small</Button>
          <Button size="lg">Large</Button>
          <Button icon={<Plus size={16} />}>With Icon</Button>
          <Button disabled>Disabled</Button>
        </div>
      </section>

      {/* Badges */}
      <section>
        <h2 className="text-lg font-semibold mb-4">Badges</h2>
        <div className="flex flex-wrap gap-3">
          <Badge variant="severity" severity="critical">Critical</Badge>
          <Badge variant="severity" severity="high">High</Badge>
          <Badge variant="severity" severity="probable">Probable</Badge>
          <Badge variant="severity" severity="possible">Possible</Badge>
          <Badge variant="status" status="active">Active</Badge>
          <Badge variant="status" status="resolved">Resolved</Badge>
          <Badge variant="status" status="false_positive">False Positive</Badge>
          <Badge>Default</Badge>
        </div>
      </section>

      {/* Stat Cards */}
      <section>
        <h2 className="text-lg font-semibold mb-4">Stat Cards</h2>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard label="Total Incidents" value="12" icon={<AlertTriangle size={20} />} iconColor="text-severity-critical" trend={8} />
          <StatCard label="Safety Score" value="87" subValue="out of 100" icon={<Shield size={20} />} iconColor="text-severity-resolved" trend={4} />
          <StatCard label="Avg Dispatch" value="38s" icon={<Zap size={20} />} iconColor="text-accent-500" trend={-12} trendLabel="faster than last month" />
          <StatCard label="Loading..." value="—" loading />
        </div>
      </section>

      {/* Cards */}
      <section>
        <h2 className="text-lg font-semibold mb-4">Cards</h2>
        <div className="grid lg:grid-cols-2 gap-4">
          <Card>
            <CardHeader><CardTitle>Card Title</CardTitle></CardHeader>
            <CardBody><p className="text-sm text-surface-400">Card body content goes here.</p></CardBody>
            <CardFooter><Button size="sm">Action</Button></CardFooter>
          </Card>
          <Card hover>
            <p className="text-sm text-surface-400">Hover card — click to interact</p>
          </Card>
        </div>
      </section>

      {/* Inputs */}
      <section>
        <h2 className="text-lg font-semibold mb-4">Inputs</h2>
        <div className="grid lg:grid-cols-2 gap-4 max-w-2xl">
          <Input label="Text Input" placeholder="Enter something..." />
          <Input label="With Error" placeholder="Invalid field" error="This field is required" />
          <Input label="With Helper" placeholder="Enter phone" helperText="Include country code" />
          <Select
            label="Select"
            options={[
              { value: 'a', label: 'Option A' },
              { value: 'b', label: 'Option B' },
            ]}
          />
        </div>
      </section>

      {/* Skeletons */}
      <section>
        <h2 className="text-lg font-semibold mb-4">Skeletons</h2>
        <div className="grid lg:grid-cols-2 gap-4">
          <SkeletonCard lines={3} />
          <SkeletonCard lines={4} />
        </div>
      </section>

      {/* Empty State */}
      <section>
        <h2 className="text-lg font-semibold mb-4">Empty States</h2>
        <Card>
          <EmptyState
            icon={<AlertTriangle size={32} />}
            title="No incidents found"
            description="Your incidents will appear here after your first detected crash."
            action={{ label: 'Learn more', onClick: () => {} }}
          />
        </Card>
      </section>
    </div>
  )
}
