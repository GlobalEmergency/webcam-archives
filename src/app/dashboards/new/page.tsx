import { Metadata } from 'next';
import DashboardEditor from '@/components/dashboard-editor';

export const metadata: Metadata = {
  title: 'Create Dashboard - Webcam Archives',
  description: 'Create a new custom webcam dashboard',
};

export default function NewDashboardPage() {
  return <DashboardEditor />;
}
