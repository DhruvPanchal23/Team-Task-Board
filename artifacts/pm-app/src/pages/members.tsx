import { useListMembers } from "@workspace/api-client-react";
import { getListMembersQueryKey } from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { CreateMemberDialog } from "@/components/forms/create-member-dialog";
import { format } from "date-fns";

export default function Members() {
  const { data: members, isLoading } = useListMembers({ query: { queryKey: getListMembersQueryKey() }});

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Team Roster</h1>
          <p className="text-sm text-muted-foreground">Manage people in your workspace.</p>
        </div>
        <CreateMemberDialog />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {isLoading ? (
           [1, 2, 3, 4, 5, 6].map(i => <Skeleton key={i} className="h-32 w-full" />)
        ) : members && members.length > 0 ? (
          members.map((member) => (
            <Card key={member.id} className="overflow-hidden hover-elevate transition-all">
              <CardContent className="p-6">
                <div className="flex items-start gap-4">
                  <Avatar className="w-12 h-12 border shadow-sm">
                    <AvatarImage src={member.avatarUrl || undefined} />
                    <AvatarFallback>{member.name.substring(0, 2).toUpperCase()}</AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-semibold text-base truncate">{member.name}</h3>
                    <p className="text-sm text-muted-foreground truncate">{member.email}</p>
                    <p className="text-xs text-muted-foreground mt-2 border border-border inline-block px-2 py-0.5 rounded-md bg-muted/50">
                      {member.role || "Member"}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))
        ) : (
          <div className="col-span-full text-center py-20 border rounded-lg border-dashed bg-card/50">
            <h3 className="text-base font-medium">No team members</h3>
            <p className="text-sm text-muted-foreground mt-1 mb-4">Add your first team member.</p>
            <CreateMemberDialog />
          </div>
        )}
      </div>
    </div>
  );
}
