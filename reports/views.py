
from datetime import timedelta
from io import BytesIO

from django.contrib.auth import get_user_model
from django.db.models import Count, Sum, Q
from django.db.models.functions import TruncMonth
from django.http import HttpResponse
from django.utils import timezone

from rest_framework.views import APIView
from rest_framework.permissions import IsAdminUser
from rest_framework.response import Response
from bookings.models import Booking
from payments.models import Payment
from operators.models import Operator
from routes.models import Route


User = get_user_model()


class AdminReportsView(APIView):

    permission_classes = [IsAdminUser]

    def get(self, request):
        print("REPORT VIEW HIT")
        print("REQUEST FORMAT:", request.query_params.get('format'))
        print("REQUEST PERIOD:", request.query_params.get('period'))

        period = request.query_params.get('period', '12m')
        export_format = request.query_params.get('export', '').lower()

        period_days = {
            '30d': 30,
            '90d': 90,
            '12m': 365,
        }

        if period not in ['30d', '90d', '12m', 'all']:
            period = '12m'

        start_date = None

        if period != 'all':
            start_date = timezone.now() - timedelta(
                days=period_days[period]
            )

        booking_filter = Q()
        booking_relation_filter = Q()

        if start_date:
            booking_filter = Q(created_at__gte=start_date)
            booking_relation_filter = Q(
                schedules__bookings__created_at__gte=start_date
            )

        bookings = Booking.objects.filter(booking_filter)
        payments = Payment.objects.filter(booking_filter)

        # Booking statistics
        booking_statistics = {
            'total': bookings.count(),
            'pending': bookings.filter(status='PENDING').count(),
            'confirmed': bookings.filter(status='CONFIRMED').count(),
            'rejected': bookings.filter(status='REJECTED').count(),
            'cancelled': bookings.filter(status='CANCELLED').count(),
        }

        # Payment statistics
        payment_statistics = {
            'total': payments.count(),
            'successful': payments.filter(status='SUCCESS').count(),
            'pending': payments.filter(status='PENDING').count(),
            'failed': payments.filter(status='FAILED').count(),
            'cancelled': payments.filter(status='CANCELLED').count(),
            'verified': payments.filter(
                status='SUCCESS',
                safaricom_verified=True
            ).count(),
        }

        verified_revenue = payments.filter(
            status='SUCCESS',
            safaricom_verified=True
        ).aggregate(
            total=Sum('amount')
        )['total'] or 0

        # Operator statistics
        operator_statistics = {
            'total': Operator.objects.count(),
            'active': Operator.objects.filter(status='active').count(),
            'pending': Operator.objects.filter(status='pending').count(),
            'inactive': Operator.objects.filter(status='inactive').count(),
            'rejected': Operator.objects.filter(status='rejected').count(),
        }

        # Passenger statistics
        passengers = User.objects.filter(
            is_staff=False,
            is_superuser=False,
            operator_staff_profile__isnull=True
        )

        passenger_statistics = {
            'total': passengers.count(),
            'active': passengers.filter(is_active=True).count(),
            'inactive': passengers.filter(is_active=False).count(),
        }

                # Bookings by operator
        operator_performance = Operator.objects.annotate(
            total_bookings=Count(
                'schedules__bookings',
                filter=booking_relation_filter,
                distinct=True
            )
        ).values(
            'id',
            'name',
            'status',
            'total_bookings'
        ).order_by('-total_bookings')

        # Popular routes
        popular_routes = Route.objects.annotate(
            total_bookings=Count(
                'schedules__bookings',
                filter=booking_relation_filter,
                distinct=True
            )
        ).values(
            'id',
            'origin',
            'destination',
            'total_bookings'
        ).order_by('-total_bookings')[:10]

        # Monthly booking trends (last 12 months)
        trend_start = timezone.now() - timedelta(days=365)

        monthly_bookings = (
            Booking.objects
            .filter(created_at__gte=trend_start)
            .annotate(month=TruncMonth('created_at'))
            .values('month')
            .annotate(total=Count('id'))
            .order_by('month')
        )

        monthly_registrations = (
            passengers
            .filter(date_joined__gte=trend_start)
            .annotate(month=TruncMonth('date_joined'))
            .values('month')
            .annotate(total=Count('id'))
            .order_by('month')
        )

        booking_trends = [
            {
                'month': item['month'].strftime('%b %Y'),
                'total': item['total']
            }
            for item in monthly_bookings
        ]

        passenger_trends = [
            {
                'month': item['month'].strftime('%b %Y'),
                'total': item['total']
            }
            for item in monthly_registrations
        ]

        # Revenue by operator
        revenue_by_operator = (
            payments
            .filter(
                status='SUCCESS',
                safaricom_verified=True
            )
            .values('booking__schedule__operator__name')
            .annotate(total_revenue=Sum('amount'))
            .order_by('-total_revenue')
        )

        report_data = {
            'period': period,
            'generated_at': timezone.now().isoformat(),
            'booking_statistics': booking_statistics,
            'payment_statistics': payment_statistics,
            'verified_revenue': str(verified_revenue),
            'operator_statistics': operator_statistics,
            'passenger_statistics': passenger_statistics,
            'operator_performance': list(operator_performance),
            'popular_routes': list(popular_routes),
            'booking_trends': booking_trends,
            'passenger_trends': passenger_trends,
            'revenue_by_operator': [
                {
                    'operator': item['booking__schedule__operator__name'] or 'Unknown',
                    'revenue': str(item['total_revenue'] or 0)
                }
                for item in revenue_by_operator
            ],
        }

        if export_format == 'xlsx':
            return self.export_excel(report_data)

        if export_format == 'pdf':
            return self.export_pdf(report_data)

        return Response(report_data)



    def export_excel(self, data):

        from openpyxl import Workbook
        from openpyxl.styles import Font, PatternFill

        workbook = Workbook()

        # Overview sheet
        sheet = workbook.active
        sheet.title = 'Platform Overview'

        sheet.append(['TRANS-CONNECT PLATFORM REPORT'])
        sheet.append(['Reporting period', data['period']])
        sheet.append(['Generated at', data['generated_at']])
        sheet.append([])

        sheet.append(['Metric', 'Value'])

        overview = [
            ['Total bookings', data['booking_statistics']['total']],
            ['Confirmed bookings', data['booking_statistics']['confirmed']],
            ['Pending bookings', data['booking_statistics']['pending']],
            ['Rejected bookings', data['booking_statistics']['rejected']],
            ['Cancelled bookings', data['booking_statistics']['cancelled']],
            ['Verified revenue (KSh)', data['verified_revenue']],
            ['Successful payments', data['payment_statistics']['successful']],
            ['Verified payments', data['payment_statistics']['verified']],
            ['Total operators', data['operator_statistics']['total']],
            ['Active operators', data['operator_statistics']['active']],
            ['Total passengers', data['passenger_statistics']['total']],
        ]

        for row in overview:
            sheet.append(row)

        # Booking trends
        trends = workbook.create_sheet('Booking Trends')
        trends.append(['Month', 'Bookings'])

        for item in data['booking_trends']:
            trends.append([item['month'], item['total']])

        # Operators
        operators = workbook.create_sheet('Operator Performance')
        operators.append(['Operator', 'Status', 'Bookings'])

        for item in data['operator_performance']:
            operators.append([
                item['name'],
                item['status'],
                item['total_bookings']
            ])
           
        # Revenue
        revenue = workbook.create_sheet('Revenue by Operator')
        revenue.append(['Operator', 'Verified Revenue (KSh)'])

        for item in data['revenue_by_operator']:
            revenue.append([
                item['operator'],
                item['revenue']
            ])

        # Passenger trends
        passengers = workbook.create_sheet('Passenger Registrations')
        passengers.append(['Month', 'Registrations'])

        for item in data['passenger_trends']:
            passengers.append([item['month'], item['total']])

        # Basic formatting
        for ws in workbook.worksheets:
            ws.freeze_panes = 'A2'

            for cell in ws[1]:
                cell.font = Font(bold=True, color='FFFFFF')
                cell.fill = PatternFill(
                    start_color='17365D',
                    end_color='17365D',
                    fill_type='solid'
                )

            for column in ws.columns:
                max_length = max(
                    len(str(cell.value or ''))
                    for cell in column
                )

                ws.column_dimensions[
                    column[0].column_letter
                ].width = min(max_length + 3, 40)

        output = BytesIO()
        workbook.save(output)
        output.seek(0)

        response = HttpResponse(
            output.getvalue(),
            content_type=(
                'application/vnd.openxmlformats-officedocument.'
                'spreadsheetml.sheet'
            )
        )

        response['Content-Disposition'] = (
            'attachment; filename="transconnect_report.xlsx"'
        )

        return response

    def export_pdf(self, data):

        from reportlab.lib import colors
        from reportlab.lib.pagesizes import A4
        from reportlab.lib.styles import getSampleStyleSheet
        from reportlab.platypus import (
            SimpleDocTemplate,
            Paragraph,
            Spacer,
            Table,
            TableStyle
        )

        output = BytesIO()

        document = SimpleDocTemplate(
            output,
            pagesize=A4,
            rightMargin=35,
            leftMargin=35,
            topMargin=35,
            bottomMargin=35
        )

        styles = getSampleStyleSheet()
        elements = []

        elements.append(
            Paragraph('TRANS-CONNECT PLATFORM REPORT', styles['Title'])
        )

        elements.append(
            Paragraph(
                f"Reporting period: {data['period']}",
                styles['Normal']
            )
        )

        elements.append(Spacer(1, 18))

        overview = [
            ['Metric', 'Value'],
            ['Total bookings', data['booking_statistics']['total']],
            ['Confirmed bookings', data['booking_statistics']['confirmed']],
            ['Pending bookings', data['booking_statistics']['pending']],
            ['Rejected bookings', data['booking_statistics']['rejected']],
            ['Cancelled bookings', data['booking_statistics']['cancelled']],
            ['Verified revenue (KSh)', data['verified_revenue']],
            ['Successful payments', data['payment_statistics']['successful']],
            ['Verified payments', data['payment_statistics']['verified']],
            ['Total operators', data['operator_statistics']['total']],
            ['Active operators', data['operator_statistics']['active']],
            ['Total passengers', data['passenger_statistics']['total']],
        ]

        table = Table(overview, repeatRows=1)

        table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#17365D')),
            ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
            ('GRID', (0, 0), (-1, -1), 0.5, colors.grey),
            ('PADDING', (0, 0), (-1, -1), 7),
            ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ]))

        elements.append(table)
        elements.append(Spacer(1, 20))

        elements.append(
            Paragraph('Top Performing Operators', styles['Heading2'])
        )

        operator_rows = [['Operator', 'Status', 'Bookings']]

        for item in data['operator_performance'][:10]:
            operator_rows.append([
                item['name'],
                item['status'],
                str(item['total_bookings'])
            ])

        operator_table = Table(operator_rows, repeatRows=1)

        operator_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#17365D')),
            ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
            ('GRID', (0, 0), (-1, -1), 0.5, colors.grey),
            ('PADDING', (0, 0), (-1, -1), 7),
        ]))

        elements.append(operator_table)
        elements.append(Spacer(1, 20))

        elements.append(
            Paragraph('Popular Routes', styles['Heading2'])
        )

        route_rows = [['Origin', 'Destination', 'Bookings']]

        for item in data['popular_routes']:
            route_rows.append([
                item['origin'],
                item['destination'],
                str(item['total_bookings'])
            ])

        route_table = Table(route_rows, repeatRows=1)

        route_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#17365D')),
            ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
            ('GRID', (0, 0), (-1, -1), 0.5, colors.grey),
            ('PADDING', (0, 0), (-1, -1), 7),
        ]))

        elements.append(route_table)

        document.build(elements)

        output.seek(0)

        response = HttpResponse(
            output.getvalue(),
            content_type='application/pdf'
        )

        response['Content-Disposition'] = (
            'attachment; filename="transconnect_report.pdf"'
        )

        return response
