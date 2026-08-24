"use client";

import { UserCheck, UserX } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useTeamOverview } from "@/hooks/use-admin-dashboard";
import { useRouter } from "next/navigation";

export function WhoIsWorkingCardIndependent() {
  const teamOverview = useTeamOverview();
  const router = useRouter();

  if (teamOverview.isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Who is working today</CardTitle>
          <CardDescription>Realtors who logged a door knock today</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-32 bg-gray-100 rounded-lg animate-pulse" />
        </CardContent>
      </Card>
    );
  }

  if (teamOverview.isError) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Who is working today</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-red-600">Failed to load realtor activity</p>
        </CardContent>
      </Card>
    );
  }

  const workingToday = teamOverview.data?.workingToday || 0;
  const idleToday = teamOverview.data?.idleToday || 0;
  const agents = teamOverview.data?.agentsWorkingToday || [];

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between space-y-0">
        <div>
          <CardTitle>Who is working today</CardTitle>
          <CardDescription>
            Realtors who actually went door-knocking today — not just assigned
          </CardDescription>
        </div>
        <button
          onClick={() => router.push("/create-team")}
          className="text-sm text-blue-600 hover:underline"
        >
          View team
        </button>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div className="flex items-center gap-3 p-3 bg-green-50 rounded-lg">
            <UserCheck className="h-8 w-8 text-green-600" />
            <div>
              <p className="text-2xl font-bold text-green-700">{workingToday}</p>
              <p className="text-xs text-green-700">Working today</p>
            </div>
          </div>
          <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
            <UserX className="h-8 w-8 text-gray-500" />
            <div>
              <p className="text-2xl font-bold text-gray-700">{idleToday}</p>
              <p className="text-xs text-gray-600">Assigned, no knocks yet</p>
            </div>
          </div>
        </div>

        {agents.length === 0 ? (
          <p className="text-sm text-gray-500 text-center py-4">
            No door knocks logged yet today
          </p>
        ) : (
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {agents.map((agent) => (
              <div
                key={agent._id}
                className="flex items-center justify-between p-2 rounded-md border bg-white"
              >
                <div>
                  <p className="text-sm font-medium text-gray-900">{agent.name}</p>
                  <p className="text-xs text-gray-500">{agent.email}</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-semibold text-blue-600">
                    {agent.knocksToday} knock{agent.knocksToday === 1 ? "" : "s"}
                  </p>
                  {agent.lastKnockAt && (
                    <p className="text-xs text-gray-500">
                      Last: {new Date(agent.lastKnockAt).toLocaleTimeString()}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
