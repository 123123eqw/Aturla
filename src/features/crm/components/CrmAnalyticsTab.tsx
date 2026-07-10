import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, PieChart, Pie, Cell, LineChart, Line, Legend,
} from 'recharts';
import { CrmService, type CrmStats } from "@/services/crm.service";
import { TrendingUp, Users, Activity, Target } from "lucide-react";

const SEGMENT_COLORS: Record<string, string> = {
  vip: '#8B5CF6',
  regular: '#3B82F6',
  at_risk: '#F97316',
  churned: '#EF4444',
  new: '#22C55E',
};

const SEGMENT_LABELS: Record<string, string> = {
  vip: 'VIP',
  regular: 'Regular',
  at_risk: 'At Risk',
  churned: 'Churned',
  new: 'New',
};

interface Props {
  stats: CrmStats | undefined;
}

export default function CrmAnalyticsTab({ stats }: Props) {
  // Segment distribution
  const { data: segmentData = [] } = useQuery({
    queryKey: ['crm-segment-distribution'],
    queryFn: () => CrmService.getSegmentDistribution(),
    staleTime: 60000,
  });

  // Revenue by segment
  const { data: revenueData = [] } = useQuery({
    queryKey: ['crm-revenue-by-segment'],
    queryFn: () => CrmService.getRevenueBySegment(),
    staleTime: 60000,
  });

  // Customer growth
  const { data: growthData = [] } = useQuery({
    queryKey: ['crm-customer-growth'],
    queryFn: () => CrmService.getCustomerGrowth(),
    staleTime: 60000,
  });

  const pieData = segmentData.map((s: any) => ({
    name: SEGMENT_LABELS[s.segment] || s.segment,
    value: s.count,
    color: SEGMENT_COLORS[s.segment] || '#6B7280',
  }));

  const barData = revenueData.map((r: any) => ({
    name: SEGMENT_LABELS[r.segment] || r.segment,
    revenue: Math.round(r.total_revenue / 1000),
    avgRevenue: Math.round(r.avg_revenue / 1000),
    customers: r.customer_count,
  }));

  const lineData = growthData.map((g: any) => ({
    month: g.month,
    new: g.new_customers,
    cumulative: g.cumulative,
  }));

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
                <Users className="h-5 w-5 text-blue-600" />
              </div>
              <div>
                <p className="text-xl font-bold">{stats?.activeLast7Days || 0}</p>
                <p className="text-xs text-muted-foreground">Active 7 Days</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
                <Activity className="h-5 w-5 text-green-600" />
              </div>
              <div>
                <p className="text-xl font-bold">{stats?.activeLast30Days || 0}</p>
                <p className="text-xs text-muted-foreground">Active 30 Days</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-purple-100 dark:bg-purple-900/30 flex items-center justify-center">
                <TrendingUp className="h-5 w-5 text-purple-600" />
              </div>
              <div>
                <p className="text-xl font-bold">Rp {((stats?.avgLifetimeValue || 0) / 1000).toFixed(0)}K</p>
                <p className="text-xs text-muted-foreground">Avg LTV</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-orange-100 dark:bg-orange-900/30 flex items-center justify-center">
                <Target className="h-5 w-5 text-orange-600" />
              </div>
              <div>
                <p className="text-xl font-bold">{(stats?.avgOrdersPerCustomer || 0).toFixed(1)}</p>
                <p className="text-xs text-muted-foreground">Avg Orders/User</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Segment Distribution Pie Chart */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Segment Distribution</CardTitle>
          </CardHeader>
          <CardContent>
            {pieData.length === 0 ? (
              <p className="text-center text-muted-foreground py-12 text-sm">No data available</p>
            ) : (
              <ResponsiveContainer width="100%" height={280}>
                <PieChart>
                  <Pie
                    data={pieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={100}
                    paddingAngle={3}
                    dataKey="value"
                    label={({ name, value }) => `${name}: ${value}`}
                  >
                    {pieData.map((entry: any, index: number) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Revenue by Segment Bar Chart */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Revenue by Segment (K)</CardTitle>
          </CardHeader>
          <CardContent>
            {barData.length === 0 ? (
              <p className="text-center text-muted-foreground py-12 text-sm">No data available</p>
            ) : (
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={barData}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(value: number) => `Rp ${value}K`} />
                  <Bar dataKey="revenue" fill="#685AFF" radius={[4, 4, 0, 0]} name="Total Revenue" />
                  <Bar dataKey="avgRevenue" fill="#22C55E" radius={[4, 4, 0, 0]} name="Avg Revenue" />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Customer Growth Line Chart */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Customer Growth (12 Months)</CardTitle>
        </CardHeader>
        <CardContent>
          {lineData.length === 0 ? (
            <p className="text-center text-muted-foreground py-12 text-sm">No data available</p>
          ) : (
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={lineData}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis yAxisId="left" tick={{ fontSize: 11 }} />
                <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Line yAxisId="left" type="monotone" dataKey="new" stroke="#22C55E" strokeWidth={2} name="New Customers" dot={{ r: 3 }} />
                <Line yAxisId="right" type="monotone" dataKey="cumulative" stroke="#685AFF" strokeWidth={2} name="Cumulative" dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
