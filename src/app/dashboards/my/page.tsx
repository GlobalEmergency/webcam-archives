import { Metadata } from 'next';
import MyDashboards from '@/components/my-dashboards';

export const metadata: Metadata = {
  title: 'My Dashboards - Webcam Archives',
  description: 'Manage your webcam dashboards',
};

export default function MyDashboardsPage() {
  return <MyDashboards />;
}
