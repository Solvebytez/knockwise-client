"use client";

import { Activity } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useTodayActivity } from "@/hooks/use-admin-dashboard";

export function ActivitySummaryCardIndependent() {
  const todayActivity = useTodayActivity();

  if (todayActivity.isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Activity className="h-5 w-5 text-blue-500" />
            Today&apos;s Door Knocks
          </CardTitle>
          <CardDescription>Live activity from your realtors</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-20 bg-gray-100 rounded-lg animate-pulse" />
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  if (todayActivity.isError) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Activity className="h-5 w-5 text-blue-500" />
            Today&apos;s Door Knocks
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-red-600">Failed to load today&apos;s activity</p>
        </CardContent>
      </Card>
    );
  }

  const data = todayActivity.data || {
    totalVisits: 0,
    appointmentsSet: 0,
    callbacks: 0,
    leads: 0,
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Activity className="h-5 w-5 text-blue-500" />
          Today&apos;s Door Knocks
        </CardTitle>
        <CardDescription>
          Whether your realtors went out and what they logged today
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-2 gap-4">
          <div className="text-center p-4 bg-blue-50 rounded-lg">
            <div className="text-2xl font-bold text-blue-600">
              {data.totalVisits || 0}
            </div>
            <div className="text-sm text-gray-600">Doors Knocked</div>
          </div>
          <div className="text-center p-4 bg-green-50 rounded-lg">
            <div className="text-2xl font-bold text-green-600">
              {data.appointmentsSet || 0}
            </div>
            <div className="text-sm text-gray-600">Appointments</div>
          </div>
          <div className="text-center p-4 bg-yellow-50 rounded-lg">
            <div className="text-2xl font-bold text-yellow-600">
              {data.callbacks || 0}
            </div>
            <div className="text-sm text-gray-600">Callbacks</div>
          </div>
          <div className="text-center p-4 bg-purple-50 rounded-lg">
            <div className="text-2xl font-bold text-purple-600">
              {data.leads || 0}
            </div>
            <div className="text-sm text-gray-600">New Leads</div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
